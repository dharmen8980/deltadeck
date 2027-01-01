"""The directory pass: creates, deletes, renames and moves, in-place edits left to the full pass,
relisting only changed or racy directories, deny and ignore, removed trees, case-only renames,
cancelled passes, and sweep / full scan agreement."""

import os
import time

import pytest
from deltadeck.config import Settings
from deltadeck.fs.guard import PathGuard
from deltadeck.tree import entries as entries_mod
from deltadeck.tree import scan as scan_mod
from helpers.fs import case_insensitive, write
from helpers.store import make_store
from helpers.watch import store_tree


@pytest.fixture
def trusted_sigs(monkeypatch):
    monkeypatch.setattr(entries_mod, "RACY_NS", 0)  # trust fresh directories (tests run fast)


def test_directory_pass_catches_create_delete_rename_and_moves(root, trusted_sigs):
    write(root / "a" / "one.md", "1")
    write(root / "a" / "two.md", "22")
    write(root / "b" / "deep" / "x.md", "x")
    write(root / "c" / "keep.md", "k")
    s = make_store(root)
    time.sleep(0.01)
    write(root / "a" / "new.md", "n")
    (root / "a" / "two.md").unlink()
    os.rename(root / "a" / "one.md", root / "a" / "uno.md")
    (root / "m").mkdir()
    write(root / "m" / "inner" / "f.md", "f")
    os.rename(root / "m", root / "c" / "m")  # mkdir + move into a known directory
    os.rename(root / "b" / "deep", root / "c" / "deep")  # directory move across parents
    ch = s.quick_check()
    files, dirs = store_tree(s)
    assert files == {"a/new.md", "a/uno.md", "c/keep.md", "c/m/inner/f.md", "c/deep/x.md"}
    assert dirs == {"a", "b", "c", "c/m", "c/m/inner", "c/deep"}
    assert {"from": "a/one.md", "to": "a/uno.md"} in ch.renames
    assert {"from": "b/deep/x.md", "to": "c/deep/x.md"} in ch.renames
    assert ch.deleted == ["a/two.md"]


def test_directory_pass_misses_in_place_edit_full_pass_catches_it(root, trusted_sigs):
    f = write(root / "d" / "f.md", "one")
    s = make_store(root)
    old = s.get("d/f.md")
    f.write_text("three")
    os.utime(f, ns=(old.mtime_ns + 10 ** 9, old.mtime_ns + 10 ** 9))
    assert s.quick_check() is None  # the directory did not change
    ch = s.sweep()
    assert ch.modified == ["d/f.md"]
    assert s.get("d/f.md").size == 5


def test_directory_pass_relists_only_changed_directories(root, trusted_sigs, monkeypatch):
    for i in range(20):
        write(root / f"d{i}" / "f.md", "x")
    s = make_store(root)
    time.sleep(0.01)
    write(root / "d7" / "g.md", "g")
    listed = []
    real = os.scandir
    monkeypatch.setattr(scan_mod.os, "scandir", lambda p: (listed.append(p), real(p))[1])
    ch = s.quick_check()
    assert ch.added == ["d7/g.md"]
    assert listed == [str(root / "d7")]
    listed.clear()
    assert s.quick_check() is None
    assert listed == []


def test_racy_directories_are_always_relisted(root):
    write(root / "d" / "f.md", "x")
    s = make_store(root)  # everything was just modified: too fresh to trust
    assert s._dir_sigs["d"] is None and s._dir_sigs[""] is None
    write(root / "d" / "g.md", "g")
    assert s.quick_check().added == ["d/g.md"]


def test_dir_sig_racy_window():
    from types import SimpleNamespace

    st = SimpleNamespace(st_mtime_ns=10 ** 9 * 100, st_ctime_ns=10 ** 9 * 100, st_ino=7)
    assert entries_mod.dir_sig(st, 10 ** 9 * 101) is None
    assert entries_mod.dir_sig(st, 10 ** 9 * 104) == (10 ** 9 * 100, 10 ** 9 * 100, 7)
    assert entries_mod.dir_sig(st, 10 ** 9 * 99) is None  # a little ahead (clock skew): still racy
    # far in the future (a file server's clock runs ahead): trusted, not re-listed on every pass
    assert entries_mod.dir_sig(st, 10 ** 9 * 20) == (10 ** 9 * 100, 10 ** 9 * 100, 7)


def test_directory_pass_respects_deny_and_ignore(root, trusted_sigs):
    write(root / "a.md", "a")
    s = make_store(root)
    time.sleep(0.01)
    write(root / "node_modules" / "x.js", "x")
    write(root / ".env", "SECRET=1")
    write(root / "ok.md", "ok")
    ch = s.quick_check()
    assert ch.added == ["ok.md"]
    files, dirs = store_tree(s)
    assert files == {"a.md", "ok.md"} and dirs == set()


def test_directory_pass_handles_a_removed_tree(root, trusted_sigs):
    write(root / "x" / "y" / "z.md", "z")
    write(root / "k.md", "k")
    s = make_store(root)
    import shutil

    shutil.rmtree(root / "x")
    ch = s.quick_check()
    assert ch.deleted == ["x/y/z.md"]
    assert store_tree(s) == ({"k.md"}, set())
    assert "x" not in s._dir_sigs and "x/y" not in s._dir_sigs


@pytest.mark.parametrize("how", ["watcher", "directory pass", "full pass"])
def test_case_only_rename_leaves_no_ghost(root, trusted_sigs, how):
    write(root / "d" / "a.md", "a")
    write(root / "d" / "Docs" / "n.md", "n")
    write(root / "k.md", "k")
    s = make_store(root)
    time.sleep(0.01)
    os.rename(root / "d" / "a.md", root / "d" / "A.md")
    os.rename(root / "d" / "Docs", root / "d" / "docs")
    if how == "watcher":  # the watcher reports both spellings, in any order
        s.apply_scopes(["d/A.md", "d/a.md"])
        s.apply_scopes(["d/Docs", "d/docs/n.md"])
        s.apply_scopes(["d/Docs/n.md"])
    elif how == "directory pass":
        s.quick_check()
    else:
        s.sweep()
    assert store_tree(s) == ({"d/A.md", "d/docs/n.md", "k.md"}, {"d", "d/docs"})
    # whatever runs next keeps it that way
    s.apply_scopes(["d/a.md", "d/Docs/n.md"])
    assert s.quick_check() is None and s.sweep() is None
    assert store_tree(s) == ({"d/A.md", "d/docs/n.md", "k.md"}, {"d", "d/docs"})


def test_old_spelling_alone_finds_the_renamed_entry(root):
    if not case_insensitive(root):
        pytest.skip("case-sensitive filesystem")
    write(root / "a.md", "a")
    s = make_store(root)
    os.rename(root / "a.md", root / "A.md")
    ch = s.apply_scopes(["a.md"])  # only the old spelling was reported
    assert store_tree(s)[0] == {"A.md"}
    assert ch.renames == [{"from": "a.md", "to": "A.md"}]


def test_large_directory_pass_with_one_create_is_cheap(root, trusted_sigs):
    big = root / "a" / "b" / "c" / "d" / "big"
    big.mkdir(parents=True)
    for i in range(20000):
        (big / f"f{i}.md").write_bytes(b"x")
    s = make_store(root)
    time.sleep(0.01)
    write(big / "new.md", "n")
    t0 = time.process_time()
    ch = s.quick_check()
    spent = time.process_time() - t0
    assert ch.added == ["a/b/c/d/big/new.md"]
    assert spent < 0.5, spent  # one listing of the directory, not a rescan per file


def test_cancelled_pass_commits_nothing(root):
    import threading

    write(root / "a.md", "a")
    s = make_store(root)
    for i in range(300):
        write(root / f"n{i}.md", "n")
    cancel = threading.Event()
    cancel.set()
    pace = entries_mod.pacer(pause=0, cancel=cancel)
    assert s.sweep(pace) is None
    assert store_tree(s)[0] == {"a.md"}
    assert s.sweep() is not None  # not cancelled: the new files show


def test_sweep_and_full_scan_agree(root):
    for i in range(30):
        write(root / f"d{i % 4}" / f"s{i % 3}" / f"f{i}.md", "x" * i)
    s = make_store(root)
    write(root / "d1" / "new.md", "n")
    (root / "d2" / "s2" / "f2.md").unlink()
    s.sweep()
    fresh = make_store(root)
    assert store_tree(s) == store_tree(fresh)
    assert s.sweep() is None


def test_hidden_fast_matches_is_hidden(root):
    g = PathGuard(Settings.make(str(root), ignore=["*.tmp", "Build?"], deny=["secret*"]))
    for name in [".env", ".env.local", "node_modules", "a.md", "X.TMP", "build1", "Build12", "secret.txt",
                 "Secret.TXT", "id_rsa", "notes.pem", ".git", ".DS_Store", "café.md", "[x].md", ""]:
        assert g.is_hidden_fast(name) == g.is_hidden(name), name


def test_many_file_scopes_apply_quickly(root):
    for i in range(50):
        d = root / f"d{i}"
        d.mkdir()
        for j in range(100):
            (d / f"f{j}.md").write_text("x")
    s = make_store(root)
    for i in range(50):
        for j in range(100):
            (root / f"d{i}" / f"f{j}.md").write_text("yy")
    scopes = [f"d{i}/f{j}.md" for i in range(50) for j in range(100)]
    t0 = time.monotonic()
    ch = s.apply_scopes(scopes)
    assert len(ch.modified) == 5000
    assert time.monotonic() - t0 < 3
