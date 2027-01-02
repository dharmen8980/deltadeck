"""Git-ignored files: shown by default and left out like ignored ones while the folder hides them
(hide_git), following .gitignore edits, subfolder roots, git failing, the backstop pass and the
watcher."""

import asyncio

import pytest
from deltadeck.config import Settings
from deltadeck.fs.guard import PathGuard
from deltadeck.fs.pathnames import canonical_path
from deltadeck.git.link import GitLink
from deltadeck.git.process import GitError
from deltadeck.git.repo import GitRepo
from deltadeck.hiding import GitIgnored
from deltadeck.tree import Store
from deltadeck.watch import Reconciler
from helpers.fs import write
from helpers.git import GIT
from helpers.hiding import write_hiding
from helpers.hiding_api import tree_of
from helpers.server import running, wait_until
from helpers.store import apply_batch

pytestmark = pytest.mark.skipif(GIT is None, reason="git (2.32+) not available")


def scanned_store(root, **kw):
    settings = Settings.make(canonical_path(str(root)), data_dir=canonical_path(str(root.parent / "d")), **kw)
    guard = PathGuard(settings)
    ignored = GitIgnored(GitLink(settings, guard).repo, guard, enabled=True)  # "Hide git-ignored files" on
    store = Store(guard, ignored)
    ignored.refresh()
    store.full_scan()
    return store


def test_git_ignored_shown_by_default(ignored_repo):
    write(ignored_repo / ".data" / "x.md", "data\n")
    # (a data dir inside the folder also turns the hidden-file settings off: the built-in defaults
    # apply, and dotfiles show, since a choice to show one could not be saved)
    with running(ignored_repo, data_dir=str(ignored_repo / ".data")) as c:
        files, dirs, hid = tree_of(c, hidden=True)
        assert files == {"a.md", "keep.log", "a.log", "gen/gen.md", "gen/deep/x.py", "objs/m.o",
                         "objs/m.c", ".gitignore"}, files
        assert dirs == {"gen", "gen/deep", "objs"}
        assert set(hid) == {"node_modules", ".env"}, set(hid)
        assert c.get("/api/search?q=zqignoredword").json()["content"] != []
        assert "hidden" not in c.get("/api/file?path=gen/gen.md").json()
        cfg = c.get("/api/config").json()
        assert "hide_git" not in cfg and cfg["hiding_enabled"] is False


def test_git_ignored_hidden_and_listed(ignored_repo):
    with running(ignored_repo, hide_git=True) as c:
        files, dirs, hid = tree_of(c)
        assert files == {"a.md", "keep.log", "objs/m.c"}, files
        assert dirs == {"objs"} and hid == {}
        files2, dirs2, hid = tree_of(c, hidden=True)
        assert (files2, dirs2) == (files, dirs)
        assert set(hid) == {"gen", "a.log", "objs/m.o", "node_modules", ".env", ".gitignore"}, set(hid)
        assert hid[".gitignore"] == {"path": ".gitignore", "name": ".gitignore", "dir": False, "reason": "dot",
                                     "kind": "text", "ext": ""}
        assert hid["gen"] == {"path": "gen", "name": "gen", "dir": True, "reason": "git"}
        assert hid["a.log"] == {"path": "a.log", "name": "a.log", "dir": False, "reason": "git",
                                "kind": "text", "ext": "log"}
        assert hid["node_modules"] == {"path": "node_modules", "name": "node_modules", "dir": True,
                                       "reason": "ignore", "rule": "node_modules"}
        assert hid[".env"]["reason"] == "deny" and "rule" not in hid[".env"]
        cfg = c.get("/api/config").json()
        assert cfg["reveal_enabled"] is True and "hide_git" not in cfg and cfg["hiding_enabled"] is True
        # search and completion never see ignored files
        assert c.get("/api/search?q=zqignoredword").json()["content"] == []
        assert c.get("/api/search?q=zqvisibleword").json()["content"][0]["path"] == "a.md"
        assert c.get("/api/complete", params={"prefix": "zqignored", "path": "gen/deep/x.py"}).json()["names"] == []
        # opened, a git-ignored file is shown and marked
        meta = c.get("/api/file?path=gen/gen.md").json()
        assert meta["hidden"] == "git"
        assert c.get("/api/content?path=a.log").json()["text"].startswith("log")
        assert "hidden" not in c.get("/api/file?path=a.md").json()
        assert "hidden" not in c.get("/api/file?path=keep.log").json()


def test_subfolder_root_and_ignored_root(ignored_repo):
    write(ignored_repo / "docs" / "n.md", "n\n")
    write(ignored_repo / "docs" / "n.log", "n\n")
    with running(ignored_repo / "docs", hide_git=True) as c:
        files, _, hid = tree_of(c, hidden=True)
        assert files == {"n.md"} and set(hid) == {"n.log"}
    with running(ignored_repo / "gen", hide_git=True) as c:  # the folder itself is ignored: git hides nothing in it
        files, _dirs, hid = tree_of(c, hidden=True)
        assert files == {"gen.md", "deep/x.py"} and hid == {}


def test_no_git_or_git_failing(ignored_repo, monkeypatch):
    with running(ignored_repo, git="off", hide_git=True) as c:  # the toggle has no effect without git
        files, _, hid = tree_of(c, hidden=True)
        assert {"a.log", "gen/gen.md", "objs/m.o"} <= files
        assert set(hid) == {"node_modules", ".env", ".gitignore"}

    def boom(self, args, **kw):
        if "ls-files" in args:
            raise GitError(504, "git took too long")
        return orig(self, args, **kw)

    orig = GitRepo.run
    monkeypatch.setattr(GitRepo, "run", boom)
    with running(ignored_repo, hide_git=True) as c:
        files, _, _ = tree_of(c)
        assert {"a.log", "gen/gen.md"} <= files


def test_gitignore_edit_hides_and_shows(ignored_repo):
    write(ignored_repo / "notes.md", "n\n")  # untracked
    store = scanned_store(ignored_repo)
    assert "notes.md" in store.entries
    write(ignored_repo / ".gitignore", "gen/\n*.log\nobjs/*.o\n*.md\n")
    ch = asyncio.run(apply_batch(store, [ignored_repo / ".gitignore"]))
    hc = [c for c in ch if c.hidden_changed]
    assert hc and hc[0].deleted == ["notes.md"]  # a.md is tracked: it stays
    assert "notes.md" not in store.entries and store.hidden["notes.md"].reason == "git"
    assert "a.md" in store.entries
    write(ignored_repo / ".gitignore", "*.log\nobjs/*.o\n")
    ch = asyncio.run(apply_batch(store, [ignored_repo / ".gitignore"]))
    added = {p for c in ch for p in c.added}
    assert {"notes.md", "gen/gen.md", "gen/deep/x.py"} <= added
    assert "gen" not in store.hidden and "gen/deep" in store.dirs


def test_new_ignored_folder_not_walked(ignored_repo):
    store = scanned_store(ignored_repo)
    write(ignored_repo / "sub" / "gen" / "big" / "f.md", "x\n")  # a new build output below a new folder
    write(ignored_repo / "sub" / "ok.md", "x\n")
    ch = store.apply_scopes(["sub"])
    assert ch is not None and ch.hidden_changed and ch.added == ["sub/ok.md"]
    assert store.hidden["sub/gen"].reason == "git"
    assert not any(p.startswith("sub/gen") for p in store.entries) and "sub/gen" not in store.dirs
    write(ignored_repo / "new.log", "x\n")  # a new ignored file reported by the watcher
    asyncio.run(apply_batch(store, [ignored_repo / "new.log"]))
    assert "new.log" not in store.entries and store.hidden["new.log"].reason == "git"
    # events inside hidden folders are dropped
    write(ignored_repo / "gen" / "late.md", "x\n")
    assert asyncio.run(apply_batch(store, [ignored_repo / "gen" / "late.md", ignored_repo / "node_modules" / "x.js"])) == []


def test_gitignore_inside_hidden_folder_not_asked(ignored_repo, monkeypatch):
    store = scanned_store(ignored_repo)
    asked = []
    monkeypatch.setattr(store, "refresh_ignored", lambda: asked.append(1))
    write(ignored_repo / "node_modules" / "pkg" / ".gitignore", "*\n")
    write(ignored_repo / "gen" / ".gitignore", "*\n")
    asyncio.run(apply_batch(store, [ignored_repo / "node_modules" / "pkg" / ".gitignore", ignored_repo / "gen" / ".gitignore"]))
    assert asked == []
    asyncio.run(apply_batch(store, [ignored_repo / ".gitignore"]))
    asyncio.run(apply_batch(store, [ignored_repo / ".git" / "info" / "exclude"]))  # inside .git, but git reads it
    assert asked == [1, 1]


def test_backstop_pass_picks_up_parent_gitignore(ignored_repo):
    write(ignored_repo / "docs" / "gen.txt", "x\n")
    store = scanned_store(ignored_repo / "docs")
    assert "gen.txt" in store.entries
    write(ignored_repo / ".gitignore", "docs/gen.txt\n")
    got = []

    async def on_change(ch):
        got.append(ch)

    rec = Reconciler(store, on_change, quick_interval=0, full_interval=0, pace=False)
    rec.request("quick", "test")
    asyncio.run(rec.run_once())
    assert any("gen.txt" in c.deleted and c.hidden_changed for c in got)
    assert store.hidden["gen.txt"].reason == "git"


def test_seen_refuses_git_ignored(ignored_repo, tmp_path):
    from helpers.roots import canon, outer, post

    write_hiding(ignored_repo, tmp_path / "seen-data", hide_git=True)
    with outer(ignored_repo, tmp_path / "seen-data") as c:
        root = canon(ignored_repo)
        r = post(c, "/api/seen/commit", {"root": root, "path": "a.log", "mtime": 1, "size": 1})
        assert r.status_code == 403, r.text
        r = post(c, "/api/seen/commit", {"root": root, "path": "a.md", "mtime": 1, "size": 1})
        assert r.status_code == 200, r.text
        r = post(c, "/api/seen/get", {"root": root, "paths": ["a.log", "gen/gen.md", "a.md"]})
        assert [x["path"] for x in r.json()["records"]] == ["a.md"]


def test_watch_follows_gitignore(ignored_repo):
    write(ignored_repo / "notes.md", "n\n")
    with running(ignored_repo, watch=True, hide_git=True) as c:
        assert "notes.md" in tree_of(c)[0]
        write(ignored_repo / ".gitignore", "gen/\n*.log\nobjs/*.o\nnotes.md\n")
        wait_until(lambda: "notes.md" not in tree_of(c)[0], timeout=15)
        assert tree_of(c, hidden=True)[2]["notes.md"]["reason"] == "git"


def test_folder_of_ignored_files_stays_visible(ignored_repo):
    write(ignored_repo / "logs" / "only.log", "x\n")  # git lists "logs/" and "logs/only.log" for this
    store = scanned_store(ignored_repo)
    assert "logs" in store.dirs and store.hidden["logs/only.log"].reason == "git"
    write(ignored_repo / "logs" / "new.md", "x\n")
    ch = asyncio.run(apply_batch(store, [ignored_repo / "logs" / "new.md"]))
    assert ch and ch[0].added == ["logs/new.md"]


def test_set_enabled_does_not_wait_for_a_git_query():
    """An update flips hide_git while a git query runs (the dialog's listing, a scoped query for new
    paths): it must not wait for git."""
    import threading
    import time

    ig = GitIgnored(lambda: None)
    ig.paths = frozenset({"logs"})
    with ig._lock:  # a query in progress
        t0 = time.monotonic()
        out: list = []
        th = threading.Thread(target=lambda: out.append(ig.set_enabled(True, refresh=False)))
        th.start()
        th.join(1.0)
        assert out == [{"logs"}] and time.monotonic() - t0 < 0.5
    assert ig.enabled
    assert ig.set_enabled(True, refresh=False) == set()
    assert ig.set_enabled(False) == {"logs"}
