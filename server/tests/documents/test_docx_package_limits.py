""".docx zip and XML safety: entity declarations, zip bombs, part counts and XML sizes by content,
corrupt or unsupported files, image limits and truncation at a block."""

import io
import os
import zipfile

import pytest
from deltadeck.docx import DocxError, convert_docx
from deltadeck.docx import limits as docx_limits
from helpers.docx_build import PNG_1PX, REL_BASE, W, image, make_docx, para

pytestmark = pytest.mark.usefixtures("fresh_docx_cache")


def test_entity_declarations_refused():
    lol = ('<?xml version="1.0"?><!DOCTYPE lolz [<!ENTITY lol "lol"><!ENTITY lol2 "&lol;&lol;&lol;">]>'
           f'<w:document xmlns:w="{"http://schemas.openxmlformats.org/wordprocessingml/2006/main"}">'
           "<w:body><w:p><w:r><w:t>&lol2;</w:t></w:r></w:p></w:body></w:document>")
    with pytest.raises(DocxError) as e:
        convert_docx(make_docx(None, document=lol))
    assert e.value.status == 422 and "entities" in e.value.detail
    xxe = '<?xml version="1.0"?><!DOCTYPE x SYSTEM "file:///etc/passwd"><x/>'
    with pytest.raises(DocxError):
        convert_docx(make_docx(None, para("x"), extra={"word/settings.xml": xxe}))
    utf16 = ('<?xml version="1.0" encoding="UTF-16"?><!DOCTYPE x [<!ENTITY a "b">]><x/>').encode("utf-16")
    with pytest.raises(DocxError):
        convert_docx(make_docx(None, para("x"), extra={"customXml/item1.xml": utf16}))


def test_zip_bomb_refused(monkeypatch):
    bomb = make_docx(None, para("x"), extra={"word/media/zeros.bin": b"\0" * (3 * 1024 * 1024)})
    with pytest.raises(DocxError) as e:
        convert_docx(bomb)
    assert e.value.status == 413 and "expands" in e.value.detail
    monkeypatch.setattr(docx_limits, "UNCOMPRESSED_MAX", 64 * 1024)
    stored = make_docx(None, para("x"), extra={"word/media/a.bin": os.urandom(80 * 1024)},
                       compression=zipfile.ZIP_STORED)
    with pytest.raises(DocxError) as e:
        convert_docx(stored)
    assert e.value.status == 413 and "uncompressed" in e.value.detail


def test_too_many_parts_and_large_xml(monkeypatch):
    monkeypatch.setattr(docx_limits, "MEMBERS_MAX", 8)
    with pytest.raises(DocxError):
        convert_docx(make_docx(None, para("x"), extra={f"x/{i}.bin": b"1" for i in range(10)}))
    monkeypatch.setattr(docx_limits, "MEMBERS_MAX", 10_000)
    monkeypatch.setattr(docx_limits, "XML_PART_MAX", 1000)
    with pytest.raises(DocxError) as e:
        convert_docx(make_docx(None, para("x" * 2000)))
    assert e.value.status == 413


def _main_part_named(name: str, document: str) -> bytes:
    """A package whose _rels/.rels points mammoth at `name` (not word/document.xml)."""
    rels = ('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            f'<Relationship Id="rId1" Type="{REL_BASE}/officeDocument" Target="{name}"/></Relationships>')
    return make_docx(None, para("decoy"), extra={"_rels/.rels": rels, name: document})




def test_xml_checks_follow_content_not_names(monkeypatch):
    # mammoth reads the part _rels/.rels names, whatever its extension: the checks must too
    lol = ('<?xml version="1.0"?><!DOCTYPE x [<!ENTITY a "AAAA"><!ENTITY b "&a;&a;&a;&a;">]>'
           f'<w:document xmlns:w="{W}"><w:body><w:p><w:r><w:t>hello &b;</w:t></w:r></w:p></w:body></w:document>')
    with pytest.raises(DocxError) as e:
        convert_docx(_main_part_named("word/main.bin", lol))
    assert e.value.status == 422 and "entities" in e.value.detail
    with pytest.raises(DocxError) as e:  # leading whitespace and a BOM do not hide it
        convert_docx(_main_part_named("word/main.dat", "\ufeff  \n" + lol))
    assert e.value.status == 422
    with pytest.raises(DocxError) as e:  # nor UTF-16 without a BOM
        convert_docx(_main_part_named("word/main.dat", lol.encode("utf-16-le")))
    assert e.value.status == 422
    ok = f'<w:document xmlns:w="{W}"><w:body>{para("real body " + "x" * 2000)}</w:body></w:document>'
    assert "real body" in convert_docx(_main_part_named("word/main.bin", ok)).markdown
    monkeypatch.setattr(docx_limits, "XML_PART_MAX", 1000)
    with pytest.raises(DocxError) as e:  # the per-part limit applies to it as well
        convert_docx(_main_part_named("word/main.bin", ok))
    assert e.value.status == 413
    # binary media do not count as XML
    monkeypatch.setattr(docx_limits, "XML_PART_MAX", 8 * 1024 * 1024)
    monkeypatch.setattr(docx_limits, "XML_TOTAL_MAX", 20_000)
    assert convert_docx(make_docx(None, para("x"), media={"big.png": PNG_1PX + os.urandom(64 * 1024)})).markdown


def test_total_xml_limit(monkeypatch):
    big = para("y" * 6000)
    data = make_docx(None, big, footnotes={1: "z" * 6000})
    monkeypatch.setattr(docx_limits, "XML_TOTAL_MAX", 10_000)
    with pytest.raises(DocxError) as e:
        convert_docx(data)
    assert e.value.status == 413 and "XML" in e.value.detail
    monkeypatch.setattr(docx_limits, "XML_TOTAL_MAX", 1_000_000)
    assert convert_docx(data).markdown
    with pytest.raises(DocxError):
        convert_docx(data, xml_total_max=10_000)  # the indexer's lower limit


def test_corrupt_and_unsupported_files():
    for data, word in [(b"not a zip at all", "not a zip"),
                       (docx_limits.OLE_MAGIC + b"\0" * 600, "password-protected"),
                       (make_docx(None, para("x"))[:200], "not a zip"),
                       (_zip({"hello.txt": "hi"}), "not a .docx")]:
        with pytest.raises(DocxError) as e:
            convert_docx(data)
        assert e.value.status == 422 and word in e.value.detail, (word, e.value.detail)
    broken = make_docx(None, document="<w:document><unclosed")
    with pytest.raises(DocxError) as e:
        convert_docx(broken)
    assert e.value.status == 422


def _zip(files):
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as z:
        for k, v in files.items():
            z.writestr(k, v)
    return buf.getvalue()


def test_image_limits(monkeypatch):
    monkeypatch.setattr(docx_limits, "IMAGES_COUNT_MAX", 1)
    body = para(image("rIdA", "first")) + para(image("rIdB", "second"))
    data = make_docx(None, body, rels={"rIdA": ("image", "media/a.png", False), "rIdB": ("image", "media/b.png", False)},
                     media={"a.png": PNG_1PX, "b.png": PNG_1PX})
    r = convert_docx(data)
    assert r.images == 1 and r.images_dropped == 1
    assert r.html.count("data:image/png") == 1 and '<img alt="second">' in r.html
    monkeypatch.setattr(docx_limits, "IMAGES_COUNT_MAX", 200)
    monkeypatch.setattr(docx_limits, "IMAGE_MAX", 10)
    r = convert_docx(data)
    assert r.images == 0 and r.images_dropped == 2 and "data:" not in r.html
    # formats a browser cannot show (EMF) are dropped too, alt text kept
    monkeypatch.setattr(docx_limits, "IMAGE_MAX", 5 * 1024 * 1024)
    emf = make_docx(None, para(image("rIdE", "vector")), rels={"rIdE": ("image", "media/e.emf", False)},
                    media={"e.emf": b"\x01\0\0\0" * 10})
    r = convert_docx(emf)
    assert r.images_dropped == 1 and '<img alt="vector">' in r.html


def test_truncation_at_a_block(monkeypatch):
    monkeypatch.setattr(docx_limits, "MARKDOWN_MAX", 60)
    r = convert_docx(make_docx(None, "".join(para(f"paragraph number {i}") for i in range(10))))
    assert r.truncated and 0 < len(r.blocks) < 10
    assert r.html.count("<p>") == len(r.blocks) == r.markdown.count("paragraph number")
