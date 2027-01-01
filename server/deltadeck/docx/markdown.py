"""The sanitized tree as markdown (search, change tracking, agents): headings, lists, tables
(rowspans keep their columns), notes, escapes."""

from __future__ import annotations

import re

from .sanitize import BLOCK_TAGS, Node, text_of

_NOTE_ID = re.compile(r"(footnote|endnote)-(?!ref-)(.+)\Z")
_NOTE_REF_ID = re.compile(r"(footnote|endnote)-ref-(.+)\Z")
_WS = re.compile(r"[ \t\r\n\f\v]+")
_BR = "\x00"
_LINE_START = re.compile(r"^([#>+=|-]|\d+[.)])", re.MULTILINE)
SPAN_MAX = 100  # colspan / rowspan a table cell is counted with, at most


def _note_label(kind: str, ident: str) -> str:
    ident = re.sub(r"[^\w-]", "", ident) or "x"
    return ident if kind == "footnote" else f"e{ident}"


def md_escape(s: str) -> str:
    s = re.sub(r"([\\`*\[\]<~])", r"\\\1", s)
    s = re.sub(r"(?<![^\W_])_|_(?![^\W_])", r"\\_", s)
    return re.sub(r"&(?=#?[A-Za-z0-9]+;)", r"\\&", s)


def _wrap(mark: str, inner: str) -> str:
    core = inner.strip()
    if not core:
        return inner
    lead = inner[:len(inner) - len(inner.lstrip())]
    trail = inner[len(inner.rstrip()):]
    return f"{lead}{mark}{core}{mark}{trail}"


def _code_span(text: str) -> str:
    text = _WS.sub(" ", text)
    if not text.strip():
        return text
    n = max((len(m) for m in re.findall(r"`+", text)), default=0) + 1
    pad = " " if text.startswith("`") or text.endswith("`") else ""
    return f"{'`' * n}{pad}{text}{pad}{'`' * n}"


def _inline(n: Node | str) -> str:
    if isinstance(n, str):
        return md_escape(_WS.sub(" ", n))
    t = n.tag
    if t == "br":
        return _BR
    if t == "img":
        return f"![{md_escape(n.attrs.get('alt', '')).strip()}]()"
    if t == "code":
        return _code_span(text_of(n))
    if t == "a":
        href = n.attrs.get("href")
        if href and href.startswith("#"):
            m = _NOTE_ID.match(href[1:])
            if m:
                return f"[^{_note_label(m.group(1), m.group(2))}]"
            if _NOTE_REF_ID.match(href[1:]):
                return ""  # the "back to the text" arrow of a note
        inner = "".join(map(_inline, n.children))
        if not href:
            return inner
        dest = href.replace(" ", "%20").replace("(", "%28").replace(")", "%29").replace("<", "%3C").replace(">", "%3E")
        return f"[{inner.strip() or md_escape(href)}]({dest})"
    inner = "".join(map(_inline, n.children))
    if t == "sup" and len(n.children) == 1 and isinstance(n.children[0], Node) and n.children[0].tag == "a":
        href = n.children[0].attrs.get("href", "")
        if _NOTE_ID.match(href[1:] if href.startswith("#") else ""):
            return inner  # a note reference: [^1], not ^[^1]
    if t in ("strong", "b"):
        return _wrap("**", inner)
    if t in ("em", "i"):
        return _wrap("*", inner)
    if t == "s":
        return _wrap("~~", inner)
    if t in BLOCK_TAGS:  # a block inside inline content (a table cell's paragraphs)
        return f" {inner} "
    return inner  # u, sub, sup: no markdown for them


def _paragraph(nodes: list[Node | str], *, breaks: str = "\\\n") -> str:
    text = "".join(map(_inline, nodes))
    text = re.sub(r" *\x00 *", _BR, text)
    text = _WS.sub(" ", text.replace("\n", " ")).strip(" " + _BR)
    text = text.replace(_BR, breaks)
    if breaks != "\\\n":
        return text
    return _LINE_START.sub(r"\\\1", text)


def _indent(text: str, pad: str) -> str:
    return "\n".join((pad + ln) if ln else ln for ln in text.split("\n"))


def is_note_list(n: Node) -> bool:
    items = [c for c in n.children if isinstance(c, Node)]
    return n.tag == "ol" and bool(items) and all(c.tag == "li" and _NOTE_ID.match(c.attrs.get("id", "")) for c in items)


def _list(n: Node, bullet: str) -> str:
    out = []
    num = 0
    for li in n.children:
        if not isinstance(li, Node):
            continue
        num += 1
        marker = f"{num}{bullet} " if n.tag == "ol" else f"{bullet} "
        body = _blocks_of(li.children if li.tag == "li" else [li], tight=True)
        first, _, rest = body.partition("\n")
        item = marker + first
        if rest:
            item += "\n" + _indent(rest, " " * len(marker))
        out.append(item.rstrip())
    return "\n".join(out)


def _blocks_of(children: list[Node | str], *, tight: bool = False) -> str:
    """Markdown of mixed content (a list item or a note): inline runs become paragraphs."""
    parts: list[str] = []
    run: list[Node | str] = []

    def flush():
        if run:
            p = _paragraph(run)
            if p:
                parts.append(p)
            run.clear()

    for c in children:
        if isinstance(c, Node) and c.tag in BLOCK_TAGS:
            flush()
            b = block_markdown(c, bullet="-")
            if b:
                parts.append(b)
        else:
            run.append(c)
    flush()
    if not tight:
        return "\n\n".join(parts)
    # a nested list follows its text directly; further paragraphs are separated by a blank line
    out = ""
    for i, p in enumerate(parts):
        if i == 0:
            out = p
        elif re.match(r"([-*+]|\d+[.)]) ", p):
            out += "\n" + p
        else:
            out += "\n\n" + p
    return out


def _rows(n: Node) -> list[Node]:
    rows = []
    for c in n.children:
        if isinstance(c, Node):
            if c.tag == "tr":
                rows.append(c)
            elif c.tag in ("thead", "tbody", "tfoot"):
                rows.extend(r for r in c.children if isinstance(r, Node) and r.tag == "tr")
    return rows


def _skip_covered(row: list[str], pending: dict[int, int]) -> None:
    while pending.get(len(row), 0) > 0:
        row.append("")


def _table(n: Node) -> str:
    grid: list[list[str]] = []
    pending: dict[int, int] = {}  # column -> rows still covered by a rowspan from above
    for tr in _rows(n):
        row: list[str] = []

        for cell in tr.children:
            if not isinstance(cell, Node) or cell.tag not in ("td", "th"):
                continue
            _skip_covered(row, pending)
            text = _paragraph(cell.children, breaks=" ").replace("|", "\\|")
            colspan = min(int(cell.attrs.get("colspan", "1")), SPAN_MAX)
            rowspan = min(int(cell.attrs.get("rowspan", "1")), SPAN_MAX)
            for c in range(len(row), len(row) + colspan):
                if rowspan > 1:
                    pending[c] = rowspan  # decremented below, together with the others
            row.append(text)
            row.extend([""] * (colspan - 1))
        _skip_covered(row, pending)
        for c in [c for c in pending if c >= len(row)]:  # covered columns right of the last cell
            while len(row) <= c:
                row.append("")
        for c in list(pending):
            pending[c] -= 1
            if pending[c] <= 0:
                del pending[c]
        grid.append(row)
    if not grid:
        return ""
    cols = max(1, max(len(r) for r in grid))
    grid = [r + [""] * (cols - len(r)) for r in grid]
    lines = ["| " + " | ".join(grid[0]) + " |", "|" + "|".join(" --- " for _ in range(cols)) + "|"]
    lines += ["| " + " | ".join(r) + " |" for r in grid[1:]]
    return "\n".join(lines)


def block_markdown(n: Node, *, bullet: str = "-") -> str:
    t = n.tag
    if t in ("h1", "h2", "h3", "h4", "h5", "h6"):
        text = _paragraph(n.children, breaks=" ")
        return f"{'#' * int(t[1])} {text}" if text else ""
    if t == "p":
        return _paragraph(n.children)
    if t == "hr":
        return "---"
    if t == "pre":
        code = text_of(n).strip("\n")
        fence = "`" * max(3, max((len(m) for m in re.findall(r"`+", code)), default=0) + 1)
        return f"{fence}\n{code}\n{fence}"
    if t == "blockquote":
        inner = _blocks_of(n.children)
        return "\n".join(("> " + ln) if ln else ">" for ln in inner.split("\n")) if inner else ""
    if t == "table":
        return _table(n)
    if t in ("ul", "ol"):
        if is_note_list(n):
            notes = []
            for li in n.children:
                if isinstance(li, Node):
                    m = _NOTE_ID.match(li.attrs["id"])
                    assert m is not None
                    body = _blocks_of(li.children)
                    first, _, rest = body.partition("\n")
                    item = f"[^{_note_label(m.group(1), m.group(2))}]: {first}"
                    if rest:
                        item += "\n" + _indent(rest, "    ")
                    notes.append(item.rstrip())
            return "\n".join(notes)
        return _list(n, bullet)
    return _paragraph([n])
