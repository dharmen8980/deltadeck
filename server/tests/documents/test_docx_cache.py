"""/api/docx and the conversion cache: size limit, invalidation, bounds, busy answers, shared
conversions, background results, blobs; and .docx in search, the seen digest, editing, PDF
export and git HEAD."""

import hashlib
import os
import subprocess

import pytest
from deltadeck.docx import DocxError, convert_cached
from deltadeck.docx import cache as docx_cache
from deltadeck.docx import limits as docx_limits
from helpers.docx_build import heading, make_docx, para, rich
from helpers.fs import write
from helpers.server import running, wait_until
from helpers.store import editing

pytestmark = pytest.mark.usefixtures("fresh_docx_cache")


def test_api_docx(root):
    rich(root / "docs" / "plan.docx")
    write(root / "notes.md", "# hi\n")
    write(root / "broken.docx", b"PK\3\4garbage")
    write(root / "secret" / ".env", "x")
    make_docx(root / ".env.docx", para("hidden"))
    with running(root) as c:
        f = c.get("/api/file?path=docs/plan.docx").json()
        assert f["kind"] == "docx"
        kinds = {x["path"]: x["kind"] for x in c.get("/api/tree").json()["files"]}
        assert kinds["docs/plan.docx"] == "docx"
        r = c.get("/api/docx?path=docs/plan.docx")
        assert r.status_code == 200
        j = r.json()
        assert j["path"] == "docs/plan.docx" and "<h1>Project plan</h1>" in j["html"]
        assert j["markdown"].startswith("# Project plan") and j["blocks"] and j["truncated"] is False
        assert j["images"] == 1 and j["images_dropped"] == 1 and isinstance(j["warnings"], list)
        m = c.get("/api/docx?path=docs/plan.docx&format=markdown").json()
        assert "html" not in m and m["markdown"] == j["markdown"]
        assert c.get("/api/docx?path=docs/plan.docx&format=pdf").status_code == 400
        assert c.get("/api/docx?path=notes.md").status_code == 400
        bad = c.get("/api/docx?path=broken.docx")
        assert bad.status_code == 422 and bad.json()["detail"]
        assert c.get("/api/docx?path=.env.docx").status_code in (403, 404)
        assert c.get("/api/docx?path=../x.docx").status_code == 403
        assert c.get("/api/docx?path=missing.docx").status_code == 404
        assert c.get("/api/docx").status_code in (400, 403, 404, 422)


def test_api_docx_size_limit(root, monkeypatch):
    rich(root / "big.docx")
    monkeypatch.setattr("deltadeck.docx.limits.DOCX_MAX", 100)
    with running(root) as c:
        r = c.get("/api/docx?path=big.docx")
        assert r.status_code == 413 and r.json()["size"] > 100  # the route's answer (the cache's has no size)


def test_cache_invalidated_on_change(root):
    p = root / "a.docx"
    make_docx(p, para("version one"))
    r1 = convert_cached(str(p))
    assert convert_cached(str(p)) is r1
    make_docx(p, para("version two, longer"))
    os.utime(p, ns=(os.stat(p).st_atime_ns, os.stat(p).st_mtime_ns + 10_000_000))
    r2 = convert_cached(str(p))
    assert r2 is not r1 and "version two" in r2.markdown
    # markdown-only results are upgraded when HTML is wanted
    docx_cache.cache_clear()
    m = convert_cached(str(p), images=False)
    assert m.html is None and convert_cached(str(p), images=False) is m
    assert convert_cached(str(p)).html == "<p>version two, longer</p>"


def test_cache_is_bounded(root, monkeypatch):
    monkeypatch.setattr(docx_limits, "CACHE_ENTRIES", 2)
    for i in range(4):
        make_docx(root / f"{i}.docx", para(f"doc {i}"))
        convert_cached(str(root / f"{i}.docx"))
    assert len(docx_cache._cache) == 2


def test_busy_conversion_answers_503_and_indexing_has_its_own_lock(root, monkeypatch):
    p = root / "a.docx"
    make_docx(p, para("hello"))
    monkeypatch.setattr(docx_limits, "BUSY_TIMEOUT", 0.05)
    with docx_cache._convert_lock:
        with pytest.raises(DocxError) as e:
            convert_cached(str(p))
        assert e.value.status == 503
        # the indexer is not held up by a foreground conversion
        assert convert_cached(str(p), images=False, background=True).markdown == "hello\n"



def test_markdown_and_html_requests_share_one_conversion(root, monkeypatch):
    """The viewer (HTML) and the change tracker (markdown) asking for one document together: the
    markdown request that gets the lock first converts with the HTML, the HTML one is then a hit."""
    import threading
    import time

    p = root / "a.docx"
    make_docx(p, para("shared"))
    calls = []
    real_convert = docx_cache.convert_docx
    monkeypatch.setattr(docx_cache, "convert_docx", lambda *a, **kw: calls.append(kw.get("images")) or real_convert(*a, **kw))
    out = {}
    with docx_cache._convert_lock:  # another document converting: both requests wait
        md = threading.Thread(target=lambda: out.setdefault("md", convert_cached(str(p), images=False)))
        md.start()
        time.sleep(0.05)
        html = threading.Thread(target=lambda: out.setdefault("html", convert_cached(str(p))))
        html.start()
        wait_until(lambda: docx_cache._html_waiting, timeout=5)
    md.join(5)
    html.join(5)
    assert calls == [True]
    assert out["md"] is out["html"] and out["html"].html == "<p>shared</p>"
    assert not docx_cache._html_waiting
    # a markdown request on its own still skips the images
    docx_cache.cache_clear()
    assert convert_cached(str(p), images=False).html is None and calls == [True, False]

def test_background_results_do_not_evict(root, monkeypatch):
    monkeypatch.setattr(docx_limits, "CACHE_ENTRIES", 2)
    for i in range(4):
        make_docx(root / f"{i}.docx", para(f"doc {i}"))
    a = convert_cached(str(root / "0.docx"))
    b = convert_cached(str(root / "1.docx"))
    convert_cached(str(root / "2.docx"), images=False, background=True)
    convert_cached(str(root / "3.docx"), images=False, background=True)
    assert convert_cached(str(root / "0.docx")) is a and convert_cached(str(root / "1.docx")) is b


def test_blob_conversion_is_cached():
    calls = []

    def read():
        calls.append(1)
        return make_docx(None, para("from git"))

    assert docx_cache.convert_blob_cached("abc123", read).markdown == "from git\n"
    assert docx_cache.convert_blob_cached("abc123", read).markdown == "from git\n"
    assert len(calls) == 1


def test_search_indexes_docx_and_reindexes(root):
    make_docx(root / "report.docx", heading("Quarterly") + para("zqdocxword appears here"))
    with running(root, watch=True) as c:
        hits = c.get("/api/search?q=zqdocxword").json()["content"]
        assert [h["path"] for h in hits] == ["report.docx"] and hits[0]["kind"] == "docx"
        assert hits[0]["matches"][0]["text"] == "zqdocxword appears here"
        assert c.get("/api/search?q=zqdocxword&types=docx").json()["content"]
        make_docx(root / "report.docx", para("zqfreshdocx replaced"))
        wait_until(lambda: c.get("/api/search?q=zqfreshdocx").json()["content"])
        wait_until(lambda: not c.get("/api/search?q=zqdocxword").json()["content"])


def test_corrupt_docx_not_indexed(root):
    write(root / "bad.docx", b"garbage")
    with running(root) as c:
        assert c.get("/api/search?q=garbage").json()["content"] == []
        assert c.get("/api/search?q=bad").json()["names"][0]["path"] == "bad.docx"


def test_seen_digest_uses_markdown(tmp_path):
    from helpers.roots import canon, outer, post

    a = tmp_path / "a"
    make_docx(a / "d.docx", para("snapshotted text"))
    with outer(a, tmp_path / "data") as c:
        md = c.get("/api/docx?path=d.docx&format=markdown").json()
        st = os.stat(a / "d.docx")
        body = {"root": canon(a), "path": "d.docx", "mtime": st.st_mtime_ns / 1e9, "size": st.st_size,
                "textSha256": hashlib.sha256(md["markdown"].encode()).hexdigest()}
        assert post(c, "/api/seen/commit", body).status_code == 200
        snap = c.get("/api/seen/snapshot", params={"root": canon(a), "path": "d.docx"}).json()["snapshot"]
        assert snap["text"] == md["markdown"]
        body["textSha256"] = "0" * 64
        assert post(c, "/api/seen/commit", body).status_code == 200
        snap = c.get("/api/seen/snapshot", params={"root": canon(a), "path": "d.docx"}).json()["snapshot"]
        assert snap is None or snap["text"] is None  # a digest of the zip, not the markdown: no text kept


def test_docx_not_editable(root, tmp_path):
    p = make_docx(root / "doc.docx", para("keep me"))
    before = (root / "doc.docx").read_bytes()
    with editing(root, tmp_path / "data") as c:
        cur = c.get("/api/content?path=doc.docx").json()
        r = c.put("/api/edit/file", json={"path": "doc.docx", "content": "overwritten", "base_sha256": cur["sha256"]})
        assert r.status_code == 415
        r = c.put("/api/edit/file", json={"path": "new.docx", "content": "x", "base_sha256": None, "create": True})
        assert r.status_code == 415
    assert (root / "doc.docx").read_bytes() == before == p and not (root / "new.docx").exists()


def test_pdf_export_accepts_docx_only_same_site(root):
    make_docx(root / "d.docx", para("x"))
    with running(root) as c:
        r = c.get("/api/pdf?path=d.docx", headers={"Sec-Fetch-Site": "cross-site"})
        assert r.status_code == 403
        r = c.get("/api/pdf?path=d.docx")  # no UI build in the tests: past the kind check
        assert r.status_code == 503


GIT = subprocess.run(["sh", "-c", "command -v git"], capture_output=True, check=False).returncode == 0


@pytest.mark.skipif(not GIT, reason="git not available")
def test_git_head_docx_is_converted(tmp_path):
    from helpers.git import GIT as GITEXE
    from helpers.git import g

    if GITEXE is None:
        pytest.skip("git (2.32+) not available")
    r = tmp_path / "repo"
    r.mkdir()
    g(r, "init", "-q", "-b", "main")
    make_docx(r / "spec.docx", heading("Spec") + para("old text"))
    write(r / "bad.docx", b"garbage")
    g(r, "add", "-A")
    g(r, "commit", "-q", "-m", "c1")
    make_docx(r / "spec.docx", heading("Spec") + para("new text"))
    with running(r) as c:
        head = c.get("/api/git/file?path=spec.docx").json()["head"]
        assert head["text"] == "# Spec\n\nold text\n" and head["binary"] is False
        bad = c.get("/api/git/file?path=bad.docx").json()["head"]
        assert bad["text"] is None and bad["binary"] is True
