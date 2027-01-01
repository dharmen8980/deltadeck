"""Which files the index takes under its caps (plan_selection): determinism, status, options,
coverage, a full disk, unreadable or failed files, and cheap changes without a full re-plan."""

import os
import sqlite3

from deltadeck import search as searchmod
from deltadeck.config import settings_from_args
from deltadeck.search import SearchIndex, index_file, plan_selection, selection_key
from deltadeck.store import Entry
from helpers.fs import write
from helpers.search import MB, bump, make_index, paths, rescan
from helpers.server import running


def E(path, kind="markdown", size=10):
    return Entry(path, path.rsplit("/", 1)[-1], size, 0, kind, path.rsplit(".", 1)[-1])


def test_plan_selection_is_deterministic():
    es = [E("deep/x/a.md"), E("b.py", "code"), E("c.md", size=50), E("d.md"), E("e.json", "json"),
          E("f.txt", "text"), E("img.png", "image"), E("big.md", size=10 * MB)]
    allowed, total, reason = plan_selection(es, MB, 3, 10**9)
    assert total == 6 and reason == "files"  # the image and the over-size file are not indexable
    assert allowed == {"d.md", "c.md", "deep/x/a.md"}
    assert plan_selection(list(reversed(es)), MB, 3, 10**9)[0] == allowed
    assert [e.path for e in sorted(es[:6], key=selection_key)] == ["d.md", "c.md", "deep/x/a.md", "f.txt", "b.py",
                                                                   "e.json"]
    allowed, _, reason = plan_selection(es, MB, 100, 75)
    assert reason == "bytes" and allowed == {"d.md", "c.md", "deep/x/a.md"}  # 10 + 50 + 10, no 10 more fits
    assert plan_selection(es, MB, 100, 10**9) == (None, 6, "")
    allowed, _, reason = plan_selection(es, MB, 100, 65)
    assert reason == "bytes" and allowed == {"d.md", "c.md"}
    allowed, _, reason = plan_selection(es, MB, 100, 25)
    assert allowed == {"d.md", "deep/x/a.md"}  # the 50-byte file is skipped, smaller ones still fit


def test_caps_and_status(root, idir):
    write(root / "a.md", "zqcap\n")
    write(root / "b.md", "zqcap\n")
    write(root / "deep/c.md", "zqcap\n")
    write(root / "x.py", "zqcap = 1\n")
    idx = make_index(root, idir, max_files=2)
    try:
        st = idx.status()
        assert st == {"indexing": False, "indexed_files": 2, "indexable_files": 4, "limit_reached": True,
                      "limit_reason": "files"}
        res = idx.search("zqcap")
        assert sorted(h["path"] for h in res["content"]) == ["a.md", "b.md"]
        assert res["indexed_files"] == 2 and res["limit_reached"] is True
        # a chosen file goes: the next one in line takes its place
        os.unlink(root / "a.md")
        rescan(idx)
        assert sorted(paths(idx, "zqcap")) == ["b.md", "deep/c.md"]
        os.unlink(root / "b.md")
        rescan(idx)
        assert sorted(paths(idx, "zqcap")) == ["deep/c.md", "x.py"]
        assert idx.status()["limit_reached"] is False
        # a new document outranks the code file
        write(root / "top.md", "zqcap\n")
        rescan(idx)
        assert sorted(paths(idx, "zqcap")) == ["deep/c.md", "top.md"]
    finally:
        idx.stop()
    idx = make_index(root, idir, max_total_bytes=len("zqcap\n") + 2)
    try:
        assert idx.status()["limit_reason"] == "bytes" and len(paths(idx, "zqcap")) == 1
    finally:
        idx.stop()


def test_cap_options_from_cli_and_env(root):
    s = settings_from_args(["--root", str(root), "--search-max-files", "7", "--search-max-total-mb", "1.5"], env={})
    assert s.search_max_files == 7 and s.search_max_total_bytes == int(1.5 * MB)
    s = settings_from_args(["--root", str(root)], env={"DELTADECK_SEARCH_MAX_FILES": "9",
                                                       "DELTADECK_SEARCH_MAX_TOTAL_MB": "3"})
    assert s.search_max_files == 9 and s.search_max_total_bytes == 3 * MB
    s = settings_from_args(["--root", str(root)], env={})
    assert s.search_max_files == 100_000 and s.search_max_total_bytes == 2048 * MB


def test_api_reports_coverage(root, data_dir):
    for n in "abc":
        write(root / f"{n}.md", "zqapi\n")
    with running(root, data_dir=str(data_dir), search_max_files=2) as c:
        res = c.get("/api/search?q=zqapi").json()
        assert res["indexed_files"] == 2 and res["indexable_files"] == 3
        assert res["limit_reached"] is True and res["limit_reason"] == "files"
        assert len(res["content"]) == 2
        assert os.path.isfile(index_file(str(data_dir / "search"), c.app.state.settings.root))
        assert c.get("/api/config").json()["desktop"] is False  # the UI then names the cap options


def test_disk_full_keeps_what_was_indexed(root, idir):
    write(root / "a.md", "zqdisk\n")
    idx = make_index(root, idir)
    try:
        idx._write_failed(sqlite3.OperationalError("database or disk is full"))
        assert idx.status()["limit_reason"] == "disk" and paths(idx, "zqdisk") == ["a.md"]
        write(root / "b.md", "zqdisk\n")
        rescan(idx)
        assert paths(idx, "zqdisk") == ["a.md"]  # not added while the disk is full
        idx.sync_with_store()  # the next full sync tries again
        assert sorted(paths(idx, "zqdisk")) == ["a.md", "b.md"] and not idx.status()["limit_reached"]
    finally:
        idx.stop()


def test_unreadable_files_take_no_slot_and_are_not_reread(root, idir, monkeypatch):
    for i in range(3):
        os.chmod(write(root / f"a{i}.md", "zqlocked\n"), 0)  # sort first, cannot be read
    for i in range(3):
        write(root / f"deep/b{i}.md", "zqopen\n")
    write(root / "deep/z.py", "zqcode = 1\n")
    reads = []
    real = SearchIndex._read
    monkeypatch.setattr(SearchIndex, "_read", lambda self, e: reads.append(e.path) or real(self, e))
    idx = make_index(root, idir, max_files=3)
    try:
        assert sorted(paths(idx, "zqopen")) == ["deep/b0.md", "deep/b1.md", "deep/b2.md"]  # 3 slots used
        st = idx.status()
        assert st["indexed_files"] == 3 and st["indexable_files"] == 4 and st["limit_reason"] == "files"
        assert reads.count("a0.md") == 1
        reads.clear()
        bump(root / "deep/b0.md", "zqopen again, longer\n")
        rescan(idx)
        assert reads == ["deep/b0.md"]  # the change alone; the unreadable files are not tried again
        os.chmod(root / "a0.md", 0o644)
        bump(root / "a0.md", "zqlocked no more\n")  # changed: tried again, and now it takes a slot
        rescan(idx)
        assert paths(idx, "zqlocked") == ["a0.md"] and len(paths(idx, "zqopen")) == 2
    finally:
        idx.stop()
        for i in range(3):
            os.chmod(root / f"a{i}.md", 0o644)


def test_failed_conversions_are_remembered_across_restarts(root, idir, monkeypatch):
    write(root / "broken.docx", b"PK not really a zip")
    write(root / "~$lock.docx", b"\x00" * 162)
    write(root / "a.md", "zqfine\n")
    idx = make_index(root, idir)
    assert idx.status()["indexable_files"] == 1 and paths(idx, "zqfine") == ["a.md"]
    idx.stop()
    reads = []
    real = SearchIndex._read
    monkeypatch.setattr(SearchIndex, "_read", lambda self, e: reads.append(e.path) or real(self, e))
    idx = make_index(root, idir)
    try:
        assert reads == []  # neither document is converted again
        write(root / "broken.docx", b"PK still not a zip, longer")
        rescan(idx)
        assert reads == ["broken.docx"]  # changed: tried again
        os.unlink(root / "broken.docx")
        rescan(idx)
        db = sqlite3.connect(idx.db_path)
        assert db.execute("SELECT path FROM skipped").fetchall() == [("~$lock.docx",)]
        db.close()
    finally:
        idx.stop()


def test_changes_under_a_cap_avoid_a_full_replan(root, idir, monkeypatch):
    write(root / "a.md", "zqcut\n")
    write(root / "b.md", "zqcut\n")
    write(root / "deep/c.py", "zqcut = 1\n")
    idx = make_index(root, idir, max_files=2)
    try:
        syncs = []
        real = idx._sync_locked
        idx._sync_locked = lambda: syncs.append(1) or real()
        bump(root / "deep/c.py", "zqcut = 22\n")  # not chosen and sorts after the last chosen file
        rescan(idx)
        bump(root / "a.md", "zqcuu\n")  # chosen, same size
        rescan(idx)
        write(root / "deep/d.json", '{"zqcut": 1}')
        rescan(idx)
        assert syncs == [] and idx._replanner is None and not idx._replan
        assert sorted(paths(idx, "zqcut")) == ["b.md"] and idx.status()["indexable_files"] == 4
        write(root / "0.md", "zqcut\n")  # outranks a chosen file: re-planned (in the background)
        ch = idx.store.full_scan()
        idx.apply_change(ch.to_json())
        assert syncs == [] and idx._replan
        idx.flush()
        assert syncs == [1] and sorted(paths(idx, "zqcu*")) == ["0.md", "a.md"]
        os.unlink(root / "a.md")  # a chosen file goes: its slot is handed on
        rescan(idx)
        assert sorted(paths(idx, "zqcut")) == ["0.md", "b.md"]
        allowed, _, _ = plan_selection(idx.store.all_entries(), MB, 2, 10**9)
        assert allowed == {"0.md", "b.md"}
    finally:
        idx.stop()


def test_room_under_a_byte_cap_is_used_without_a_replan(root, idir):
    write(root / "a.md", "zqroom\n")
    write(root / "big.md", "zqroom" + "x" * 100 + "\n")
    idx = make_index(root, idir, max_total_bytes=60)
    try:
        assert idx.status()["limit_reason"] == "bytes" and paths(idx, "zqroom") == ["a.md"]
        syncs = []
        real = idx._sync_locked
        idx._sync_locked = lambda: syncs.append(1) or real()
        write(root / "z/small.py", "zqroom = 1\n")  # sorts last and fits
        rescan(idx)
        write(root / "z/huge.py", "zqroom = 1" + "#" * 100 + "\n")  # sorts last, does not fit
        rescan(idx)
        assert syncs == [] and sorted(paths(idx, "zqroom")) == ["a.md", "z/small.py"]
        assert plan_selection(idx.store.all_entries(), MB, 10**6, 60)[0] == {"a.md", "z/small.py"}
    finally:
        idx.stop()


def test_replans_are_throttled_and_off_the_change_handler(root, idir, monkeypatch):
    import threading

    monkeypatch.setattr(searchmod, "REPLAN_INTERVAL", 0.3)
    write(root / "a.md", "zqthr\n")
    write(root / "b.md", "zqthr\n")
    idx = make_index(root, idir, max_files=1)
    try:
        threads = []
        real = idx._sync_locked
        idx._sync_locked = lambda: threads.append(threading.current_thread().name) or real()
        for i in range(5):
            write(root / f"{i}.md", "zqthr\n")  # each outranks the chosen file
            ch = idx.store.full_scan()
            idx.apply_change(ch.to_json())
        t = idx._replanner
        assert t is not None
        t.join(5)
        assert threads and len(threads) <= 2 and set(threads) == {"search-replan"}
        assert paths(idx, "zqthr") == ["0.md"]
    finally:
        idx.stop()
