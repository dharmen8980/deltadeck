"""The contentless index kept in step with the store: rows in and out (contentless delete or
tombstones), tombstone rebuilds and failed writes retried."""

import os
import sqlite3

import pytest
from deltadeck.search import CONTENTLESS_DELETE, maintenance
from helpers.fs import write
from helpers.search import bump, make_index, paths, rescan


@pytest.mark.parametrize("delete_mode", [True, False], ids=["contentless_delete", "tombstone"])
def test_insert_update_delete_rename(root, idir, delete_mode):
    if delete_mode and not CONTENTLESS_DELETE:
        pytest.skip("SQLite < 3.43")
    write(root / "a.md", "# A\nzqalpha here\n")
    write(root / "sub/b.py", "x = 'zqbeta'\n")
    idx = make_index(root, idir, contentless_delete=delete_mode)
    try:
        assert paths(idx, "zqalpha") == ["a.md"] and paths(idx, "zqbeta") == ["sub/b.py"]
        # the index holds no text: the FTS table is contentless
        db = sqlite3.connect(idx.db_path)
        assert db.execute("SELECT body FROM docs").fetchall() == [(None,), (None,)]
        assert db.execute("SELECT count(*) FROM sqlite_master WHERE name = 'docs_content'").fetchone() == (0,)
        db.close()
        bump(root / "a.md", "# A\nzqgamma now\n")
        rescan(idx)
        assert paths(idx, "zqalpha") == [] and paths(idx, "zqgamma") == ["a.md"]
        os.rename(root / "sub/b.py", root / "sub/c.py")
        ch = rescan(idx)
        assert ch.renames == [{"from": "sub/b.py", "to": "sub/c.py"}]
        assert paths(idx, "zqbeta") == ["sub/c.py"]
        os.unlink(root / "a.md")
        rescan(idx)
        assert paths(idx, "zqgamma") == []
        assert idx.status()["indexed_files"] == 1
        if not delete_mode:
            assert idx._dead == 3  # unlinked rows, never matched again
    finally:
        idx.stop()


def test_tombstones_rebuilt_when_too_many(root, idir, monkeypatch):
    monkeypatch.setattr(maintenance, "TOMBSTONE_REBUILD_MIN", 2)
    for i in range(3):
        write(root / f"f{i}.md", f"zqdead{i}\n")
    write(root / "keep.md", "zqkeep\n")
    idx = make_index(root, idir, contentless_delete=False)
    try:
        for i in range(3):
            os.unlink(root / f"f{i}.md")
        rescan(idx)
        assert idx._dead == 0  # the FTS table was recreated and the survivors indexed again
        assert paths(idx, "zqkeep") == ["keep.md"] and paths(idx, "zqdead0") == []
    finally:
        idx.stop()


def test_failed_write_is_retried_on_a_later_change(root, idir, monkeypatch):
    monkeypatch.setattr(maintenance, "RETRY_INTERVAL", 0.0)
    write(root / "a.md", "zqretry\n")
    idx = make_index(root, idir)
    try:
        idx._write_failed(sqlite3.OperationalError("database is locked"))
        assert idx.status()["limit_reason"] == "error"
        write(root / "b.md", "zqretry\n")
        rescan(idx)
        assert sorted(paths(idx, "zqretry")) == ["a.md", "b.md"] and not idx.status()["limit_reached"]
    finally:
        idx.stop()


def test_tombstones_rebuilt_by_bytes_in_the_background(root, idir, monkeypatch):
    monkeypatch.setattr(maintenance, "TOMBSTONE_REBUILD_BYTES", 1000)
    write(root / "keep.md", "zqkeep\n")
    write(root / "big.md", "zqbig " + "y" * 600 + "\n")
    idx = make_index(root, idir, contentless_delete=False)
    try:
        bump(root / "big.md", "zqbig " + "z" * 650 + "\n")
        rescan(idx)
        assert idx._dead == 1 and idx._dead_bytes > 600
        builds = []
        real = idx.build
        idx.build = lambda: builds.append(idx.indexing) or real()
        bump(root / "big.md", "zqbig " + "w" * 700 + "\n")
        rescan(idx)  # waits for the background build
        assert builds == [True] and idx._dead == 0 and idx._dead_bytes == 0
        assert paths(idx, "zqbig") == ["big.md"] and paths(idx, "zqkeep") == ["keep.md"]
    finally:
        idx.stop()
