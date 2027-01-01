"""mammoth's HTML parsed into a small tree of allow-listed tags and attributes (Node), and that
tree serialised back to HTML."""

from __future__ import annotations

import html
import re
from html.parser import HTMLParser

BLOCK_TAGS = {"h1", "h2", "h3", "h4", "h5", "h6", "p", "ul", "ol", "li", "table", "thead", "tbody",
              "tfoot", "tr", "th", "td", "blockquote", "pre", "hr"}
INLINE_TAGS = {"br", "strong", "b", "em", "i", "u", "s", "sub", "sup", "a", "img", "code"}
ALLOWED = BLOCK_TAGS | INLINE_TAGS
VOID = {"br", "hr", "img"}
DROP_WITH_CONTENT = {"script", "style", "template", "iframe", "object", "embed", "svg", "math", "noscript",
                     "textarea", "title", "head", "select", "option", "frameset", "frame", "noembed", "xmp"}
TOP_BLOCKS = {"h1", "h2", "h3", "h4", "h5", "h6", "p", "ul", "ol", "table", "blockquote", "pre", "hr"}
_ID = re.compile(r"[A-Za-z_][A-Za-z0-9_.:-]{0,127}\Z")
_SPAN = re.compile(r"[1-9][0-9]{0,2}\Z")
_DATA_IMG = re.compile(r"data:(image/(?:png|jpeg|gif|webp|bmp));base64,[A-Za-z0-9+/=]+\Z")
_CTRL = re.compile(r"[\x00-\x20\x7f]+")
_TAG_BYTES = 16  # what an element's tags are counted as in markup_len


def safe_href(href: str) -> str | None:
    """http(s), mailto and in-document #fragments; anything else is refused (None)."""
    h = href.strip()
    if h.startswith("#"):
        return h if _ID.match(h[1:]) else None
    probe = _CTRL.sub("", h).lower()
    if probe.startswith(("http://", "https://", "mailto:")):
        return h if not any(c in h for c in "\x00\r\n\t") else None
    return None


class Node:
    __slots__ = ("attrs", "children", "tag")

    def __init__(self, tag: str, attrs: dict[str, str] | None = None):
        self.tag = tag
        self.attrs = attrs or {}
        self.children: list[Node | str] = []


def _clean_attrs(tag: str, attrs: list[tuple[str, str | None]]) -> dict[str, str] | None:
    """The allowed attributes of `tag`; None means 'drop the element, keep its children'."""
    a = {k.lower(): (v or "") for k, v in attrs}
    out: dict[str, str] = {}
    if tag == "a":
        href = safe_href(a["href"]) if "href" in a else None
        if href is not None:
            out["href"] = href
        if "id" in a and _ID.match(a["id"]):
            out["id"] = a["id"]
        return out or None
    if tag == "img":
        if _DATA_IMG.match(a.get("src", "")):
            out["src"] = a["src"]
        out["alt"] = a.get("alt", "")
        return out
    if tag in ("td", "th"):
        for k in ("colspan", "rowspan"):
            if k in a and _SPAN.match(a[k].strip()):
                out[k] = a[k].strip()
        return out
    if tag == "li" and "id" in a and _ID.match(a["id"]):
        out["id"] = a["id"]
    return out


class _Sanitizer(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.root = Node("#root")
        # open elements: (tag, node); node None for an element that was dropped but whose children are kept
        self.open: list[tuple[str, Node | None]] = []
        self.skip = 0  # depth inside a DROP_WITH_CONTENT element

    def _parent(self) -> Node:
        for _tag, node in reversed(self.open):
            if node is not None:
                return node
        return self.root

    def handle_starttag(self, tag, attrs):
        if self.skip:
            if tag in DROP_WITH_CONTENT:
                self.skip += 1
            return
        if tag in DROP_WITH_CONTENT:
            self.skip = 1
            return
        clean = _clean_attrs(tag, attrs) if tag in ALLOWED else None
        node = Node(tag, clean) if clean is not None else None
        if node is not None:
            self._parent().children.append(node)
        if tag not in VOID:
            self.open.append((tag, node))

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)
        if tag not in VOID and not self.skip:
            self.handle_endtag(tag)

    def handle_endtag(self, tag):
        if self.skip:
            if tag in DROP_WITH_CONTENT:
                self.skip -= 1
            return
        for i in range(len(self.open) - 1, -1, -1):
            if self.open[i][0] == tag:
                del self.open[i:]
                return

    def handle_data(self, data):
        if not self.skip and data:
            self._parent().children.append(data)


def sanitize(markup: str) -> Node:
    """Parse `markup` into a tree of allowed elements only (top-level inline content wrapped in <p>)."""
    p = _Sanitizer()
    p.feed(markup)
    p.close()
    out = Node("#root")
    loose: list[Node | str] = []

    def flush():
        if any(isinstance(c, Node) or c.strip() for c in loose):
            para = Node("p")
            para.children = list(loose)
            out.children.append(para)
        loose.clear()

    for c in p.root.children:
        if isinstance(c, Node) and c.tag in TOP_BLOCKS:
            flush()
            out.children.append(c)
        elif isinstance(c, Node) and c.tag in BLOCK_TAGS:  # stray li/tr/td...: keep the text
            flush()
            para = Node("p")
            para.children = [text_of(c)]
            out.children.append(para)
        else:
            loose.append(c)
    flush()
    return out


def text_of(n: Node | str) -> str:
    return n if isinstance(n, str) else "".join(text_of(c) for c in n.children)


def to_html(n: Node | str) -> str:
    if isinstance(n, str):
        return html.escape(n, quote=False)
    attrs = "".join(f' {k}="{html.escape(v, quote=True)}"' for k, v in n.attrs.items())
    if n.tag in VOID:
        return f"<{n.tag}{attrs}>"
    return f"<{n.tag}{attrs}>{''.join(to_html(c) for c in n.children)}</{n.tag}>"


def markup_len(n: Node | str) -> int:
    """HTML length without image data."""
    if isinstance(n, str):
        return len(n)
    return _TAG_BYTES + sum(len(k) + len(v) for k, v in n.attrs.items() if k != "src") + sum(map(markup_len, n.children))
