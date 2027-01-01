"""The .docx HTML sanitiser: dangerous markup, safe hrefs, and style maps inside the document ignored."""

import pytest
from deltadeck.docx import convert_docx, safe_href, sanitize, to_html
from helpers.docx_build import make_docx, para

pytestmark = pytest.mark.usefixtures("fresh_docx_cache")


def test_sanitizer_strips_dangerous_markup():
    dirty = ('<p onclick="x()" style="color:red" class="c">hi<script>alert(1)</script>'
             '<style>p{}</style><a href="javascript:alert(1)">js</a> <a href=" JaVa\tscript:x">js2</a>'
             '<a href="file:///etc/passwd">file</a> <a href="other.docx">rel</a> <a href="data:text/html,x">data</a>'
             '<a href="mailto:a@b.c">mail</a> <a href="#frag">frag</a> <a href="HTTPS://ok.example">ok</a>'
             '<img src="http://evil/x.png" alt="ext" onerror="x()"><img src="data:image/svg+xml;base64,PHN2Zz4=" alt="svg">'
             '<iframe src="x">inner</iframe><svg><text>svgtext</text></svg><span>kept</span>'
             '<td colspan="2" rowspan="x">c</td></p><table><tr><td colspan="3" rowspan="2" style="x">t</td></tr></table>')
    h = "".join(to_html(c) for c in sanitize(dirty).children)
    for bad in ("onclick", "style", "class", "script", "alert", "javascript", "file:", "other.docx",
                "data:text", "evil", "onerror", "svg+xml", "iframe", "inner", "svgtext"):
        assert bad not in h.lower(), bad
    assert '<a href="mailto:a@b.c">mail</a>' in h and '<a href="#frag">frag</a>' in h
    assert '<a href="HTTPS://ok.example">ok</a>' in h
    assert '<img alt="ext">' in h and '<img alt="svg">' in h
    assert "kept" in h and ">js<" not in h and "js2" in h and "rel" in h
    assert '<td colspan="3" rowspan="2">t</td>' in h


def test_safe_href():
    assert safe_href("http://x") == "http://x" and safe_href("mailto:x@y") == "mailto:x@y"
    for bad in ("javascript:x", "vbscript:x", "data:x", "file:///x", "../x.md", "x.docx", "#", "# x", "//x"):
        assert safe_href(bad) is None, bad


def test_mammoth_style_map_in_the_document_is_ignored():
    # a document can carry its own mammoth style map; it must not be able to produce markup
    data = make_docx(None, para("text", style="Heading1"),
                     extra={"mammoth/style-map": "p[style-name='heading 1'] => script"})
    r = convert_docx(data)
    assert r.html == "<h1>text</h1>"
