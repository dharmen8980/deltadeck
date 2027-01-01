"""One .docx conversion, uncached: the zip checks, mammoth, the sanitizer, then HTML (images as
data: URIs, or none) and markdown side by side, cut at a block when either grows too large."""

from __future__ import annotations

import base64
import io
import re
import zipfile
import zlib
from dataclasses import dataclass

from . import limits
from .markdown import block_markdown, is_note_list
from .package import check_package, open_package
from .result import DocxError, DocxResult
from .sanitize import Node, markup_len, sanitize, to_html


@dataclass
class _Images:
    embed: bool
    count: int = 0
    total: int = 0
    dropped: int = 0


def _convert_image(state: _Images):
    import mammoth

    def convert(image) -> dict:
        if not state.embed:
            return {}
        ctype = (image.content_type or "").lower()
        if ctype not in limits.IMAGE_TYPES or state.count >= limits.IMAGES_COUNT_MAX:
            state.dropped += 1
            return {}
        try:
            with image.open() as f:
                data = f.read(limits.IMAGE_MAX + 1)
        except Exception:  # noqa: BLE001 - missing part
            state.dropped += 1
            return {}
        if len(data) > limits.IMAGE_MAX or state.total + len(data) > limits.IMAGES_TOTAL_MAX:
            state.dropped += 1
            return {}
        state.count += 1
        state.total += len(data)
        return {"src": f"data:{ctype};base64,{base64.b64encode(data).decode('ascii')}"}

    return mammoth.images.img_element(convert)


# Common Word styles mammoth does not map by default; the sanitizer and the markdown converter
# already handle these tags.
STYLE_MAP = """\
p[style-name='Title'] => h1:fresh
p[style-name='Subtitle'] => h2:fresh
p[style-name='Quote'] => blockquote > p:fresh
p[style-name='Intense Quote'] => blockquote > p:fresh
p[style-name='HTML Preformatted'] => pre:separator('\\n')
r[style-name='HTML Code'] => code
u => u"""
# mammoth notes every paragraph or run style it has no mapping for; nearly every real document
# has some, and they only mean "shown as a plain paragraph", so they are not listed.
_UNRECOGNISED_STYLE = re.compile(r"Unrecognised (paragraph|run|table) style")


def convert_docx(source: str | bytes, *, images: bool = True, xml_total_max: int | None = None) -> DocxResult:
    """Convert a .docx (a path or its bytes). Raises DocxError (413 too large, 422 unreadable).
    `xml_total_max` lowers the limit on the XML mammoth may parse (search indexing)."""
    import mammoth

    data, z = open_package(source)
    with z:
        try:
            check_package(z, xml_total_max=xml_total_max)
        except (zipfile.BadZipFile, zlib.error, OSError, ValueError, EOFError, RuntimeError, NotImplementedError):
            raise DocxError(422, "the document is damaged (could not read the zip)") from None
    state = _Images(embed=images)
    try:
        res = mammoth.convert_to_html(io.BytesIO(data), convert_image=_convert_image(state),
                                      style_map=STYLE_MAP, include_embedded_style_map=False, external_file_access=False)
    except DocxError:
        raise
    except KeyError:
        raise DocxError(422, "not a .docx document (a required part is missing)") from None
    except Exception as e:  # noqa: BLE001 - malformed XML, damaged zip, unexpected structure
        raise DocxError(422, f"the document is damaged or not a .docx ({type(e).__name__})") from None
    tree = sanitize(res.value)
    html_parts: list[str] = []
    md_parts: list[str] = []
    blocks: list[list[int]] = []
    line = 1
    html_len = md_len = 0
    truncated = False
    bullets = {"ul": "-", "ol": "."}
    prev_tag = None
    for n in tree.children:
        assert isinstance(n, Node)
        bullet = "-"
        if n.tag in ("ul", "ol") and not is_note_list(n):
            # two lists in a row would merge in markdown: alternate the marker
            if prev_tag == n.tag:
                bullets[n.tag] = {"-": "*", "*": "-", ".": ")", ")": "."}[bullets[n.tag]]
            else:
                bullets[n.tag] = "-" if n.tag == "ul" else "."
            bullet = bullets[n.tag]
        md = block_markdown(n, bullet=bullet).strip("\n")
        if not md.strip():
            continue
        prev_tag = n.tag
        h = to_html(n)
        mlen = len(md.encode("utf-8")) + 2
        hlen = markup_len(n)
        if md_len + mlen > limits.MARKDOWN_MAX or html_len + hlen > limits.HTML_MAX:
            truncated = True
            break
        md_len += mlen
        html_len += hlen
        nlines = md.count("\n") + 1
        blocks.append([line, line + nlines - 1])
        line += nlines + 1
        md_parts.append(md)
        html_parts.append(h)
    warnings = []
    for m in res.messages:
        text = str(getattr(m, "message", m))
        if _UNRECOGNISED_STYLE.match(text):
            continue
        if text not in warnings:
            warnings.append(text)
        if len(warnings) >= limits.WARNINGS_MAX:
            break
    return DocxResult(html="\n".join(html_parts) if images else None,
                      markdown="\n\n".join(md_parts) + ("\n" if md_parts else ""),
                      blocks=blocks, warnings=warnings, truncated=truncated,
                      images=state.count, images_dropped=state.dropped)
