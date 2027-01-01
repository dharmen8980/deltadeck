""".docx conversion (deltadeck.docx) to sanitized HTML and markdown: escapes, lists, images,
merged table cells, style maps and bookmarks."""

import pytest
from deltadeck.docx import convert_docx, sanitize
from deltadeck.docx import markdown as docx_markdown
from helpers.docx_build import STYLES, anchor_link, make_docx, para, rich, run

pytestmark = pytest.mark.usefixtures("fresh_docx_cache")


def test_html_and_markdown():
    r = convert_docx(rich())
    h = r.html
    assert "<h1>Project plan</h1>" in h and "<h2>Goals</h2>" in h
    assert "<strong>fast</strong>" in h and "<em>well</em>" in h
    assert "<ul><li>one<ul><li>nested</li></ul></li><li>two</li></ul>" in h
    assert "<table>" in h and "<td><p>a|b</p></td>" in h
    assert '<a href="https://example.com/?a=1&amp;b=2">the site</a>' in h
    assert "javascript" not in h and "bad link" in h  # the link is gone, its text stays
    assert '<a href="#_Toc1">jump</a>' in h
    assert '<img src="data:image/png;base64,' in h and 'alt="a tiny dot"' in h
    assert '<img alt="remote picture">' in h and "example.com/x.png" not in h
    assert '<li id="footnote-1">' in h and 'href="#footnote-1"' in h
    assert r.images == 1 and r.images_dropped == 1

    md = r.markdown
    assert md.startswith("# Project plan\n\n## Goals\n\nShip **fast** and *well*[^1]\n")
    assert "- one\n  - nested\n- two\n" in md
    assert "1. first\n2. second\n" in md
    assert "| Name | Value |\n| --- | --- |\n| a\\|b | 2 |" in md
    assert "[the site](https://example.com/?a=1&b=2) and bad link and [jump](#_Toc1)" in md
    assert "![a tiny dot]()" in md and "![remote picture]()" in md
    assert "data:" not in md and "base64" not in md
    assert md.rstrip().endswith("[^1]: The footnote text.")
    # one [start, end] markdown line range per top-level HTML element
    lines = md.split("\n")
    assert len(r.blocks) == h.count("\n") + 1
    assert lines[r.blocks[0][0] - 1] == "# Project plan"
    s, e = r.blocks[3]
    assert lines[s - 1:e] == ["- one", "  - nested", "- two"]


def test_markdown_escapes_and_consecutive_lists():
    body = (para("# not a heading, *not* emphasis, snake_case, _under_, [x] <b> &amp;")
            + para("a", num=(1, 0)) + para("between") + para("b", num=(1, 0)))
    md = convert_docx(make_docx(None, body)).markdown
    assert md.startswith("\\# not a heading, \\*not\\* emphasis, snake_case, \\_under\\_, \\[x\\] \\<b> \\&amp;")
    assert "- a\n\nbetween\n\n- b" in md


def test_markdown_only_skips_images():
    r = convert_docx(rich(), images=False)
    assert r.html is None and r.images == 0 and "![a tiny dot]()" in r.markdown
    assert r.markdown == convert_docx(rich()).markdown


def _tc(text: str, vmerge: str | None = None) -> str:
    pr = {None: "", "restart": '<w:tcPr><w:vMerge w:val="restart"/></w:tcPr>',
          "continue": "<w:tcPr><w:vMerge/></w:tcPr>"}[vmerge]
    return f"<w:tc>{pr}{para(text) if text else para()}</w:tc>"


def test_rowspan_keeps_markdown_columns():
    rows = [[_tc("A"), _tc("B"), _tc("C")],
            [_tc("tall", "restart"), _tc("x1"), _tc("x2")],
            [_tc("", "continue"), _tc("y"), _tc("z")],
            [_tc("a"), _tc("b"), _tc("c")]]
    body = "<w:tbl>" + "".join("<w:tr>" + "".join(r) + "</w:tr>" for r in rows) + "</w:tbl>"
    r = convert_docx(make_docx(None, body))
    assert 'rowspan="2"' in r.html
    assert r.markdown == ("| A | B | C |\n| --- | --- | --- |\n| tall | x1 | x2 |\n|  | y | z |\n| a | b | c |\n")
    # a span in the middle column, and one in the last column
    h = docx_markdown._table(sanitize('<table><tr><td>1</td><td rowspan="3">m</td><td rowspan="2">r</td></tr>'
                                "<tr><td>2</td></tr><tr><td>3</td><td>r3</td></tr></table>").children[0])
    assert h.split("\n")[2:] == ["| 2 |  |  |", "| 3 |  | r3 |"]


def test_style_map_and_quiet_style_notes():
    styles = STYLES.replace("</w:styles>", (
        '<w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/></w:style>'
        '<w:style w:type="paragraph" w:styleId="Subtitle"><w:name w:val="Subtitle"/></w:style>'
        '<w:style w:type="paragraph" w:styleId="Quote"><w:name w:val="Quote"/></w:style>'
        '<w:style w:type="paragraph" w:styleId="Odd"><w:name w:val="Odd Style"/></w:style></w:styles>'))
    under = '<w:r><w:rPr><w:u w:val="single"/></w:rPr><w:t>under</w:t></w:r>'
    body = (para("The title", style="Title") + para("The sub", style="Subtitle") + para("wise words", style="Quote")
            + para("odd", style="Odd") + para("plain ", under))
    r = convert_docx(make_docx(None, body, extra={"word/styles.xml": styles}))
    assert r.html == ("<h1>The title</h1>\n<h2>The sub</h2>\n<blockquote><p>wise words</p></blockquote>\n"
                      "<p>odd</p>\n<p>plain <u>under</u></p>")
    assert r.markdown.startswith("# The title\n\n## The sub\n\n> wise words\n")
    assert r.warnings == []  # "Unrecognised paragraph style: Odd Style" is not listed


def test_bookmark_anchor_kept():
    body = ('<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:bookmarkStart w:id="0" w:name="_Toc1"/>'
            + run("Intro") + '<w:bookmarkEnd w:id="0"/></w:p>' + para(anchor_link("_Toc1", "go")))
    r = convert_docx(make_docx(None, body))
    assert r.html == '<h1><a id="_Toc1"></a>Intro</h1>\n<p><a href="#_Toc1">go</a></p>'
    assert r.markdown == "# Intro\n\n[go](#_Toc1)\n"
