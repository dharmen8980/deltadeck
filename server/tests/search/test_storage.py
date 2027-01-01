"""Where the index database lives and how it survives: incremental restarts, rebuilds of mismatched,
corrupt, symlinked or damaged databases, temp and in-memory fallbacks, shared data dirs, stop,
pruning, temp sweeps and lock files."""

import os
import sqlite3
import tempfile

import pytest
from deltadeck import search as searchmod
from deltadeck.config import Settings, canonical_path
from deltadeck.paths import PathGuard
from deltadeck.search import SearchIndex, index_file, prune_indexes, root_key
from deltadeck.store import Store
from helpers.fs import write
from helpers.search import bump, make_index, paths, rescan
from helpers.store import make_store


def test_persists_and_restarts_incrementally(root, idir, monkeypatch):
    for i in range(5):
        write(root / f"f{i}.md", f"zqpersist{i}\n")
    idx = make_index(root, idir)
    db_path = idx.db_path
    assert idx.location == "data" and db_path == index_file(str(idir), idx.root)
    assert oct(os.stat(db_path).st_mode & 0o777) == "0o600"
    idx.stop()
    bump(root / "f1.md", "zqpersistchanged\n")
    os.unlink(root / "f2.md")
    write(root / "new.md", "zqpersistnew\n")
    reads = []
    real = SearchIndex._read
    monkeypatch.setattr(SearchIndex, "_read", lambda self, e: reads.append(e.path) or real(self, e))
    idx = make_index(root, idir)
    try:
        assert idx.db_path == db_path
        assert sorted(reads) == ["f1.md", "new.md"]  # only what changed is read again
        assert paths(idx, "zqpersist0") == ["f0.md"] and paths(idx, "zqpersist2") == []
        assert paths(idx, "zqpersistchanged") == ["f1.md"] and paths(idx, "zqpersistnew") == ["new.md"]
        assert idx.status()["indexed_files"] == 5
    finally:
        idx.stop()


@pytest.mark.parametrize("key,value", [("schema", "0"), ("tokenize", "porter"), ("root", "/elsewhere"),
                                       ("mode", "other")])
def test_mismatched_db_is_rebuilt(root, idir, key, value):
    write(root / "a.md", "zqrebuild\n")
    idx = make_index(root, idir)
    path = idx.db_path
    idx.stop()
    db = sqlite3.connect(path)
    db.execute("UPDATE info SET value = ? WHERE key = ?", (value, key))
    db.commit()
    db.close()
    idx = make_index(root, idir)
    try:
        assert idx.location == "data" and idx.db_path == path
        assert paths(idx, "zqrebuild") == ["a.md"]
        db = sqlite3.connect(path)
        assert dict(db.execute("SELECT key, value FROM info").fetchall())[key] != value
        db.close()
    finally:
        idx.stop()


@pytest.mark.parametrize("kind", ["garbage", "foreign", "truncated"])
def test_corrupt_or_foreign_db_is_rebuilt(root, idir, kind):
    write(root / "a.md", "zqcorrupt\n")
    idx = make_index(root, idir)
    path = idx.db_path
    idx.stop()
    if kind == "garbage":
        with open(path, "wb") as f:
            f.write(b"this is not a database" * 100)
    elif kind == "foreign":
        os.unlink(path)
        db = sqlite3.connect(path)
        db.execute("CREATE TABLE something (x)")
        db.commit()
        db.close()
    else:
        with open(path, "r+b") as f:
            f.truncate(1024)
    idx = make_index(root, idir)
    try:
        assert idx.location == "data" and paths(idx, "zqcorrupt") == ["a.md"]
    finally:
        idx.stop()


def test_symlinked_db_is_not_followed(root, idir, tmp_path):
    write(root / "a.md", "zqlinkdb\n")
    victim = write(tmp_path / "victim.txt", "keep me")
    idir.mkdir(parents=True)
    store = make_store(root)
    os.symlink(victim, index_file(str(idir), store.root))
    idx = make_index(root, idir, store=store)
    try:
        assert paths(idx, "zqlinkdb") == ["a.md"]
        assert victim.read_text() == "keep me"
        assert not os.path.islink(idx.db_path)
    finally:
        idx.stop()


def test_corruption_while_running_resets(root, idir):
    write(root / "a.md", "zqrun\n")
    idx = make_index(root, idir)
    try:
        calls = []
        real = idx._reset
        idx._reset = lambda: calls.append(1) or real()
        upsert = idx.upsert

        def broken_once(e, commit=True):
            del idx.upsert
            raise sqlite3.DatabaseError("malformed")
        idx.upsert = broken_once
        write(root / "b.md", "zqrun2\n")
        rescan(idx)  # waits for the rebuild it starts
        assert calls == [1] and idx.upsert == upsert and not idx.indexing
        assert sorted(paths(idx, "zqrun*")) == ["a.md", "b.md"]
    finally:
        idx.stop()


def test_data_dir_inside_root_uses_temp_file(root):
    from deltadeck.app import search_index_dir

    write(root / "a.md", "zqtemp\n")
    before = sorted(os.listdir(root))
    settings = Settings.make(canonical_path(str(root)), data_dir=canonical_path(str(root / ".data")))
    assert search_index_dir(settings) is None
    store = Store(PathGuard(settings))
    store.full_scan()
    idx = make_index(root, None, store=store)
    tmp = idx._tmp_dir
    try:
        assert idx.location == "temp" and os.path.isdir(tmp) and idx.db_path.startswith(tmp)
        assert paths(idx, "zqtemp") == ["a.md"]
        assert sorted(os.listdir(root)) == before  # nothing written inside the root
    finally:
        idx.stop()
    assert not os.path.exists(tmp)


def test_temp_dir_inside_root_uses_memory(root, monkeypatch):
    write(root / "a.md", "zqmem\n")
    monkeypatch.setattr(tempfile, "tempdir", str(root / "tmp"))
    idx = make_index(root, None)
    try:
        assert idx.location == "memory" and idx._tmp_dir is None
        assert paths(idx, "zqmem") == ["a.md"]
        assert sorted(os.listdir(root)) == ["a.md"]
    finally:
        idx.stop()


def test_unwritable_data_dir_falls_back_to_temp(root, tmp_path):
    write(root / "a.md", "zqro\n")
    blocker = write(tmp_path / "file-not-dir", "x")
    idx = make_index(root, blocker / "search")
    try:
        assert idx.location == "temp" and paths(idx, "zqro") == ["a.md"]
    finally:
        idx.stop()


def test_two_roots_share_a_data_dir(tmp_path, idir):
    r1, r2 = tmp_path / "one", tmp_path / "two"
    write(r1 / "a.md", "zqshared one\n")
    write(r2 / "a.md", "zqshared two\n")
    i1 = make_index(r1, idir)
    i2 = make_index(r2, idir)
    try:
        assert i1.location == i2.location == "data" and i1.db_path != i2.db_path
        assert i1.search("zqshared")["content"][0]["matches"][0]["text"] == "zqshared one"
        assert i2.search("zqshared")["content"][0]["matches"][0]["text"] == "zqshared two"
        assert sorted(os.listdir(idir)) == sorted(
            f"{root_key(i.root)}.sqlite3{s}" for i in (i1, i2) for s in ("", "-shm", "-wal", ".lock"))
    finally:
        i1.stop()
        i2.stop()


def test_same_root_twice_second_uses_temp(root, idir):
    write(root / "a.md", "zqtwice\n")
    i1 = make_index(root, idir)
    i2 = make_index(root, idir)  # another viewer of the same folder: the lock is taken
    try:
        assert i1.location == "data" and i2.location == "temp"
        assert paths(i1, "zqtwice") == paths(i2, "zqtwice") == ["a.md"]
    finally:
        i2.stop()
        i1.stop()
    i3 = make_index(root, idir, build=False)
    try:
        assert i3.location == "data"  # released on stop
    finally:
        i3.stop()


def test_stop_closes_and_releases(root, idir):
    write(root / "a.md", "zqstop\n")
    idx = make_index(root, idir, build=False)
    idx.stop()
    assert idx._db is None and idx._lock_fd is None
    assert idx.search("zqstop")["content"] == []
    idx.build()  # a build after stop does nothing
    idx.apply_change({"added": ["a.md"], "modified": [], "deleted": [], "renames": []})
    assert os.path.exists(idx.db_path)  # a data-dir index persists


def test_prune_indexes(tmp_path, idir):
    r1, r2 = tmp_path / "one", tmp_path / "two"
    write(r1 / "a.md", "x\n")
    write(r2 / "a.md", "x\n")
    i1 = make_index(r1, idir)
    i2 = make_index(r2, idir)
    i2.stop()
    write(idir / "notes.sqlite3", "not ours")
    try:
        # r1 is in use: kept even though not listed; r2 is gone from the recent list
        assert prune_indexes(str(idir), []) == [root_key(i2.root)]
        assert not os.path.exists(i2.db_path) and os.path.exists(i1.db_path)
        assert os.path.exists(idir / "notes.sqlite3")
    finally:
        i1.stop()
    assert prune_indexes(str(idir), [i1.root]) == []
    assert prune_indexes(str(idir), []) == [root_key(i1.root)]
    assert prune_indexes(str(tmp_path / "missing"), []) == []


def test_sweep_temp_removes_only_abandoned(root, tmp_path, monkeypatch):
    tmp = tmp_path / "systmp"
    tmp.mkdir()
    monkeypatch.setattr(tempfile, "tempdir", str(tmp))
    write(root / "a.md", "zqsweep\n")
    live = make_index(root, None)  # a running viewer's temporary index: locked
    old = write(tmp / "deltadeck-search-dead" / "index.sqlite3", "x").parent  # a killed viewer's leftover
    young = write(tmp / "deltadeck-search-new" / "index.sqlite3", "x").parent
    other = write(tmp / "unrelated" / "f", "x").parent
    past = os.stat(old).st_mtime - 3600
    for d in (old, other, live._tmp_dir):
        os.utime(d, (past, past))
    try:
        assert live.location == "temp"
        assert searchmod.sweep_temp(str(tmp)) == ["deltadeck-search-dead"]
        assert not old.exists() and young.exists() and other.exists() and os.path.isdir(live._tmp_dir)
        assert paths(live, "zqsweep") == ["a.md"]
    finally:
        live.stop()


def _damage_pages(path, n=40):
    """Overwrite n pages in the middle of the database with garbage (FTS segment pages)."""
    pages = os.path.getsize(path) // 4096
    with open(path, "r+b") as f:
        for k in range(n):
            f.seek((pages // 2 + k) * 4096)
            f.write(os.urandom(4096))


def test_damaged_segments_are_found_on_restart(root, idir):
    words = [f"zqw{i:04d}" for i in range(400)]
    for i in range(300):
        write(root / f"f{i}.md", " ".join(words[(i * 7 + j) % 400] for j in range(200)) + "\n")
    idx = make_index(root, idir)
    path = idx.db_path
    idx.stop()
    _damage_pages(path)
    idx = make_index(root, idir)  # the build checks a reused database first
    try:
        assert idx._gen == 1  # found and started over
        assert idx.location == "data" and idx.status()["indexed_files"] == 300
        for w in words:
            assert len(paths(idx, w, limit=50)) > 0
        db = sqlite3.connect(path)
        assert db.execute("PRAGMA quick_check").fetchall() == [("ok",)]
        db.close()
    finally:
        idx.stop()


class _BrokenDb:
    """Wraps the index connection: full-text queries fail as on a damaged database."""

    def __init__(self, db):
        self.db = db

    def execute(self, sql, *a):
        if "MATCH" in sql:
            raise sqlite3.DatabaseError("database disk image is malformed")
        return self.db.execute(sql, *a)

    def __getattr__(self, name):
        return getattr(self.db, name)


def test_damage_found_by_a_query_rebuilds_once(root, idir):
    write(root / "a.md", "zqdamaged\n")
    idx = make_index(root, idir)
    try:
        resets = []
        real = idx._reset
        idx._reset = lambda: resets.append(1) or real()
        idx._db = _BrokenDb(idx._db)
        res = idx.search("zqdamaged")
        assert res["content"] == [] and res["indexing"] is True
        idx.search("zqdamaged")  # the second query runs on the fresh database
        idx.flush()
        assert resets == [1] and not idx.indexing and paths(idx, "zqdamaged") == ["a.md"]
        assert idx.search('zq"x')["content"] == []  # a query error is not damage
        assert resets == [1]
    finally:
        idx.stop()


def test_lock_on_an_unlinked_lock_file_is_not_taken(tmp_path, monkeypatch):
    path = str(tmp_path / "x.lock")
    real = searchmod.fcntl.flock
    calls = []

    def flock(fd, op):
        if not calls:  # a prune removes the file between our open and flock
            os.unlink(path)
        calls.append(1)
        return real(fd, op)
    monkeypatch.setattr(searchmod.fcntl, "flock", flock)
    fd = searchmod._try_lock(path)
    try:
        assert fd is not None and len(calls) == 2
        assert os.fstat(fd).st_ino == os.stat(path).st_ino
        assert searchmod._try_lock(path) is None  # held: the file on disk is the locked one
    finally:
        os.close(fd)
