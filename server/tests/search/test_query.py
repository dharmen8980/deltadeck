"""Search hits and snippets (deltadeck.search): snippets read from disk with diacritic folding,
following changed and deleted files, path-guarded, from the docx cache within a budget."""

import os

from deltadeck import search as searchmod
from deltadeck.search import match_lines, needles_for
from helpers.fs import write
from helpers.search import bump, make_index, paths


def test_snippets_read_from_disk_with_diacritics(root, idir):
    write(root / "cv.md", "intro\nMy Résumé is here\nresume again\n")
    write(root / "nfd.md", "plain\nCafé au lait\n")
    write(root / "ascii.md", "the resume line\n")
    idx = make_index(root, idir)
    try:
        res = idx.search("resume")
        hits = {h["path"]: h for h in res["content"]}
        assert set(hits) == {"cv.md", "ascii.md"}
        m = hits["cv.md"]["matches"]
        assert [x["line"] for x in m] == [2, 3] and hits["cv.md"]["match_count"] == 2
        assert m[0]["text"] == "My Résumé is here" and m[0]["ranges"] == [[3, 9]]
        assert m[0]["offset"] == len(b"intro\n")
        # an accented query finds the plain spelling too, and NFD text (combining accent)
        assert {h["path"] for h in idx.search("résumé")["content"]} == {"cv.md", "ascii.md"}
        h = idx.search("café")["content"]
        assert [x["path"] for x in h] == ["nfd.md"]
        line = h[0]["matches"][0]
        s, e = line["ranges"][0]
        assert line["text"][s:e] == "Café"
    finally:
        idx.stop()


def test_match_lines_folding_unit():
    lines, n = match_lines("ÉCOLE x\nnaïve\nNAIVE\n", needles_for("ecole naive"), ["ecole", "naive"])
    assert n == 3 and lines[0]["ranges"] == [[0, 5]]
    assert [x["text"] for x in lines] == ["ÉCOLE x", "naïve", "NAIVE"]
    lines, n = match_lines("Straße\n", needles_for("strasse"))
    assert n == 0  # FTS does not fold ß either


def test_snippets_follow_changed_and_deleted_files(root, idir):
    write(root / "a.md", "zqchanged first\n")
    write(root / "b.md", "zqchanged second\n")
    idx = make_index(root, idir)
    try:
        # edited on disk, not yet seen by the store: the current text gives the lines
        (root / "a.md").write_text("new top\nstill zqchanged here\n")
        os.unlink(root / "b.md")
        res = idx.search("zqchanged")
        assert [h["path"] for h in res["content"]] == ["a.md"]
        assert res["content"][0]["matches"][0] == {"line": 2, "offset": 8, "text": "still zqchanged here",
                                                   "ranges": [[6, 15]]}
        # store knows the new version but the index still has the old one: a stale hit with no
        # match left is dropped
        bump(root / "a.md", "nothing left\n")
        idx.store.full_scan()
        assert idx.search("zqchanged")["content"] == []
    finally:
        idx.stop()


def test_snippets_are_path_guarded(root, idir, tmp_path):
    write(tmp_path / "outside.md", "zqoutside secret\n")
    write(root / "a.md", "zqoutside inside\n")
    idx = make_index(root, idir)
    try:
        # the indexed file is swapped for a symlink to a file outside the root
        os.unlink(root / "a.md")
        os.symlink(tmp_path / "outside.md", root / "a.md")
        assert idx.search("zqoutside")["content"] == []
    finally:
        idx.stop()
    write(root / "ok.md", "zqdenied\n")
    write(root / "other.md", "zqdenied\n")
    idx = make_index(root, idir)
    try:
        idx.store.guard.deny = (*idx.store.guard.deny, "ok.md")  # denied after it was indexed
        assert paths(idx, "zqdenied") == ["other.md"]
    finally:
        idx.stop()


def test_docx_snippets_from_cache_and_budget(root, idir, monkeypatch):
    from deltadeck import docx as docxmod
    from helpers.docx_build import make_docx, para

    make_docx(root / "r.docx", para("zqdocxsnip line"))
    docxmod.cache_clear()
    idx = make_index(root, idir)
    try:
        h = idx.search("zqdocxsnip")["content"]
        assert h[0]["path"] == "r.docx" and h[0]["matches"][0]["text"] == "zqdocxsnip line"
        docxmod.cache_clear()
        monkeypatch.setattr(searchmod, "SNIPPET_BUDGET", -1.0)  # no time to convert: listed without lines
        h = idx.search("zqdocxsnip")["content"]
        assert h == [{"path": "r.docx", "kind": "docx", "score": h[0]["score"], "matches": [], "match_count": 0}]
    finally:
        idx.stop()
        docxmod.cache_clear()


def test_hit_changed_on_disk_before_the_watcher_saw_it(root, idir):
    write(root / "c.md", "zqfoo here\n")
    write(root / "d.md", "zqfoo too\n")
    idx = make_index(root, idir)
    try:
        bump(root / "c.md", "nothing now\n")  # the store has not seen it yet
        assert paths(idx, "zqfoo") == ["d.md"]
    finally:
        idx.stop()
