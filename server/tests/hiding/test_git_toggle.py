"""The git-ignored toggle (hide_git): tracked by default, listed, the header, live changes, tree
marks, .gitignore edits, throttled git queries and no git at all."""

import asyncio

from deltadeck.config import Settings
from deltadeck.hiding import HidingPrefs, load_prefs
from deltadeck.hiding import gitignored as gitignored_mod
from helpers.fs import write
from helpers.git import needs_git
from helpers.hiding_api import drain, files, items, rows, search, started, state, upd
from helpers.roots import canon, outer
from helpers.store import apply_batch


@needs_git
def test_git_ignored_files_are_tracked_by_default(tmp_path, repo):
    with outer(repo, tmp_path / "data") as c:
        started(c, repo)
        visible, hid = files(c)
        assert {"plans/p.md", "CLAUDE.local.md"} <= visible
        assert ".claude/settings.json" not in visible and hid[".claude"]["reason"] == "dot"  # a dotfile
        assert search(c, "zqplanword") == ["plans/p.md"]
        assert "hidden" not in c.get("/api/file", params={"path": "plans/p.md"}).json()
        s = state(c)
        assert s["git_available"] is True and s["hide_git"] is False
        # a change inside a git-ignored folder is reported like any other
        write(repo / "plans" / "p.md", "zqplanword changed\n")
        ch = c.sw.app.state.store.apply_scopes(["plans/p.md"])
        assert ch is not None and ch.modified == ["plans/p.md"]


@needs_git
def test_git_ignored_visible_by_default_listed(tmp_path, repo, monkeypatch):
    monkeypatch.setattr(gitignored_mod, "LISTING_EVERY_S", 0.0)
    with outer(repo, tmp_path / "data") as c:
        store = started(c, repo)
        rs = rows(c)
        assert rs["plans"] == {"path": "plans", "name": "plans", "dir": True, "group": "git", "visible": True}
        assert rs["CLAUDE.local.md"]["group"] == "git" and rs["CLAUDE.local.md"]["visible"] is True
        assert rs[".claude"]["group"] == "dot" and rs[".claude"]["visible"] is False  # hidden as a dotfile
        assert "draft.md" not in rs
        assert "plans/p.md" in files(c)[0] and set(files(c)[1]) == {".claude", ".gitignore"}
        # a new git-ignored folder: visible, and listed
        write(repo / ".gitignore", "plans/\nCLAUDE.local.md\nlogs/\n")
        write(repo / "logs" / "a.txt", "zqlogsword\n")
        store.apply_scopes([".gitignore", "logs"])
        assert "logs/a.txt" in files(c)[0]
        rs = rows(c)
        assert rs["logs"] == {"path": "logs", "name": "logs", "dir": True, "group": "git", "visible": True}
        # unchecked: hidden by a choice, still in the git group
        r = upd(c, {"hide": ["logs"]})
        assert r.json()["applied"]["hidden"] == ["logs/a.txt"] and r.json()["hide"] == ["logs"]
        assert rows(c)["logs"] == {"path": "logs", "name": "logs", "dir": True, "group": "git", "visible": False,
                                   "choice": "hide"}
        assert search(c, "zqlogsword") == []


@needs_git
def test_hide_git_header(tmp_path, repo):
    with outer(repo, tmp_path / "data") as c:
        store = started(c, repo)
        assert upd(c, {"hide": ["plans/p.md", "draft.md"]}).status_code == 200
        r = upd(c, {"hide_git": True})  # the header: all git-ignored items, also future ones
        assert r.status_code == 200, r.text
        assert r.json()["hide_git"] is True and r.json()["hide"] == ["draft.md"]  # choices on git items cleared
        assert r.json()["applied"]["hidden"] == ["CLAUDE.local.md"]
        hid = files(c)[1]
        assert hid["plans"] == {"path": "plans", "name": "plans", "dir": True, "reason": "git"}
        assert hid["CLAUDE.local.md"]["reason"] == "git"
        assert rows(c)["plans"]["group"] == "git" and rows(c)["plans"]["visible"] is False
        # a new git-ignored file is hidden after a refresh
        write(repo / ".gitignore", "plans/\nCLAUDE.local.md\n*.tmp\n")
        write(repo / "x.tmp", "t\n")
        store.apply_scopes(["x.tmp"])
        store.refresh_ignored()
        assert "x.tmp" not in files(c)[0] and files(c)[1]["x.tmp"]["reason"] == "git"
        # one item shown inside
        r = upd(c, {"show": ["plans/p.md"]})
        assert r.json()["applied"]["shown"] == ["plans/p.md"] and r.json()["show"] == ["plans/p.md"]
        assert rows(c)["plans/p.md"]["group"] == "git" and rows(c)["plans/p.md"]["choice"] == "show"
        # the header again: everything shown, the choice dropped
        r = upd(c, {"hide_git": False})
        assert r.json()["show"] == [] and sorted(r.json()["applied"]["shown"]) == ["CLAUDE.local.md", "x.tmp"]
        assert {"plans/p.md", "CLAUDE.local.md", "x.tmp"} <= files(c)[0]
    prefs = load_prefs(Settings.make(str(repo), data_dir=str(tmp_path / "data")))
    assert prefs == HidingPrefs(False, (), (), ("draft.md",))


@needs_git
def test_git_toggle_live(tmp_path, repo):
    with outer(repo, tmp_path / "data") as c:
        started(c, repo)
        q = c.sw.app.state.store.subscribe()
        r = upd(c, {"hide_git": True})
        assert r.status_code == 200, r.text
        assert r.json()["hide_git"] is True
        assert r.json()["applied"]["hidden"] == ["CLAUDE.local.md", "plans/p.md"]
        change = next(e for e in drain(q) if isinstance(e, dict))
        assert sorted(change["deleted"]) == ["CLAUDE.local.md", "plans/p.md"]
        visible, hid = files(c)
        assert hid["plans"]["reason"] == "git" and "rule" not in hid["plans"]
        assert "draft.md" in visible and hid[".claude"]["reason"] == "dot"
        assert search(c, "zqplanword") == []
        r = upd(c, {"hide_git": False})
        assert r.json()["applied"]["shown"] == ["CLAUDE.local.md", "plans/p.md"]
        assert search(c, "zqplanword") == ["plans/p.md"]


def tree_marks(c):
    """(files /api/tree marks ignored, ignored_dirs)."""
    t = c.get("/api/tree").json()
    return {f["path"] for f in t["files"] if f.get("ignored")}, set(t["ignored_dirs"])


@needs_git
def test_tree_marks_git_ignored_items(tmp_path, repo):
    write(repo / "plans" / "deep" / "q.md", "q\n")
    with outer(repo, tmp_path / "data") as c:
        started(c, repo)
        t = c.get("/api/tree").json()
        marked, dirs = tree_marks(c)
        assert marked == {"plans/p.md", "plans/deep/q.md", "CLAUDE.local.md"}  # also inside an ignored folder
        assert dirs == {"plans", "plans/deep"}
        assert set(t["ignored_dirs"]) <= set(t["dirs"])
        assert not any("ignored" in f for f in t["files"] if f["path"] in ("a.md", "draft.md"))
        # hidden, then shown again by a choice: still marked
        assert upd(c, {"hide_git": True}).status_code == 200
        assert tree_marks(c) == (set(), set())
        assert upd(c, {"show": ["plans"]}).status_code == 200
        assert tree_marks(c) == ({"plans/p.md", "plans/deep/q.md"}, {"plans", "plans/deep"})
        assert upd(c, {"hide": ["plans"]}).status_code == 200
        assert tree_marks(c) == (set(), set())


@needs_git
def test_gitignore_change_marks_live(tmp_path, repo):
    """While git-ignored files are shown, a .gitignore change asks git again: nothing is hidden,
    the dimmed items change (a "change" with ignored_changed)."""
    with outer(repo, tmp_path / "data") as c:
        store = started(c, repo)
        v = c.get("/api/tree").json()["version"]
        write(repo / ".gitignore", "plans/\nCLAUDE.local.md\ndraft.md\n")
        got = asyncio.run(apply_batch(store, [repo / ".gitignore"]))
        assert "draft.md" in tree_marks(c)[0] and "draft.md" in files(c)[0]
        ch = next(ch for ch in got if ch.ignored_changed)
        assert not ch.added and not ch.deleted and ch.to_json()["ignored_changed"] is True
        assert c.get("/api/tree").json()["version"] > v
        write(repo / ".gitignore", "CLAUDE.local.md\n")
        got = asyncio.run(apply_batch(store, [repo / ".gitignore"]))
        assert tree_marks(c) == ({"CLAUDE.local.md"}, set())
        assert any(ch.ignored_changed for ch in got)
        # a new file git ignores is marked when it shows up
        write(repo / ".gitignore", "*.log\n")
        asyncio.run(apply_batch(store, [repo / ".gitignore"]))
        write(repo / "new.log", "x\n")
        asyncio.run(apply_batch(store, [repo / "new.log"]))
        assert "new.log" in files(c)[0] and tree_marks(c)[0] == {"new.log"}
        # a backstop pass sees a change made behind the watcher's back
        write(repo / ".gitignore", "draft.md\n")
        assert store.refresh_ignored() is not None
        assert tree_marks(c)[0] == {"draft.md"}
        assert store.refresh_ignored() is None  # nothing changed: no event


@needs_git
def test_items_queries_git_throttled(tmp_path, repo, monkeypatch):
    calls = []
    orig = gitignored_mod.GitIgnored._query

    def counting(self, *a, **kw):
        calls.append(1)
        return orig(self, *a, **kw)

    monkeypatch.setattr(gitignored_mod.GitIgnored, "_query", counting)
    with outer(repo, tmp_path / "data") as c:
        started(c, repo)
        assert len(calls) == 1  # at startup (the tree dims what git ignores)
        items(c)  # within LISTING_EVERY_S: the last answer
        assert len(calls) == 1
        c.sw.app.state.store.ignored._listed_at -= gitignored_mod.LISTING_EVERY_S
        items(c)
        assert len(calls) == 2
        assert upd(c, {"show": ["draft.md"]}).status_code == 200  # an update never asks git
        assert len(calls) == 2
        assert c.sw.app.state.store.ignored.paths  # kept for the listing, hiding nothing
        assert {h["reason"] for h in files(c)[1].values()} == {"dot"}  # only .claude and .gitignore


@needs_git
def test_git_toggle_without_git(tmp_path, repo):
    with outer(repo, tmp_path / "data", git="off") as c:
        c.root = canon(repo)
        assert state(c)["git_available"] is False
        r = upd(c, {"hide_git": True})
        assert r.status_code == 200 and r.json()["applied"] == {"hidden": [], "shown": []}
        assert "plans/p.md" in files(c)[0]
        assert items(c)["git_available"] is False
