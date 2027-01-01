"""User-hidden files elsewhere (git status, seen, completion) and hiding regressions."""

import asyncio

import pytest
from deltadeck.watch import watcher as watcher_mod
from deltadeck.watch.watcher import _apply_batch
from helpers.fs import write
from helpers.git import g, needs_git
from helpers.hiding_api import files, rows, started, state, upd
from helpers.roots import outer, post

# -- elsewhere -------------------------------------------------------------------------------------


@needs_git
def test_user_hidden_left_out_of_git_status_seen_and_completion(tmp_path, repo):
    write(repo / "notes" / "n.py", "def zqnotesname():\n    pass\n")
    with outer(repo, tmp_path / "data", allow_edit=True) as c:
        started(c, repo)
        assert post(c, "/api/seen/commit", {"root": c.root, "path": "draft.md", "mtime": 1, "size": 1}).status_code == 200
        assert upd(c, {"hide": ["draft.md"], "add_rules": ["notes"]}).status_code == 200
        st = {f["path"] for f in c.get("/api/git/status").json()["files"]}
        assert "draft.md" not in st and "notes/n.py" not in st and ".gitignore" not in st
        assert c.get("/api/seen", params={"root": c.root}).json()["records"] == []
        r = post(c, "/api/seen/commit", {"root": c.root, "path": "draft.md", "mtime": 1, "size": 1})
        assert r.status_code == 403
        assert c.get("/api/complete", params={"prefix": "zqnotes"}).json()["names"] == []
        # still readable and editable
        meta = c.get("/api/file", params={"path": "draft.md"}).json()
        assert meta["hidden"] == "user"
        cur = c.get("/api/content", params={"path": "draft.md"}).json()
        tok = c.get("/api/config").json()["edit_token"]
        r = c.put("/api/edit/file", json={"path": "draft.md", "content": "edited\n", "base_sha256": cur["sha256"]},
                  headers={"X-Edit-Token": tok})
        assert r.status_code == 200, r.text
        assert (repo / "draft.md").read_text() == "edited\n"
        # unhidden, the seen record comes back (it was kept)
        assert state(c)["rules"] == ["notes"] and state(c)["hide"] == ["draft.md"]
        upd(c, {"show": ["draft.md"]})
        assert [x["path"] for x in c.get("/api/seen", params={"root": c.root}).json()["records"]] == ["draft.md"]


# -- regressions -----------------------------------------------------------------------------------

@pytest.fixture
def nm_repo(tmp_path):
    """node_modules is both a built-in entry and in .gitignore (the usual case)."""
    r = tmp_path / "nm"
    r.mkdir()
    g(r, "init", "-q", "-b", "main")
    write(r / ".gitignore", "node_modules/\nplans/\n")
    write(r / "a.md", "a\n")
    g(r, "add", "-A")
    g(r, "commit", "-q", "-m", "first")
    write(r / "node_modules" / "foo" / "i.js", "foo\n")
    write(r / "node_modules" / "bar" / "i.js", "bar\n")
    write(r / "plans" / "p.md", "p\n")
    return r


@needs_git
@pytest.mark.parametrize("show_first", [True, False])
def test_hide_git_header_keeps_builtin_choices(tmp_path, nm_repo, show_first):
    with outer(nm_repo, tmp_path / "data") as c:
        started(c, nm_repo)
        if show_first:
            assert upd(c, {"show": ["node_modules/foo"]}).status_code == 200
        assert upd(c, {"hide_git": True}).status_code == 200
        if not show_first:
            assert upd(c, {"show": ["node_modules/foo"]}).status_code == 200
        r = upd(c, {"hide_git": False})
        assert r.status_code == 200, r.text
        assert r.json()["show"] == ["node_modules/foo"]  # a built-in exception, not a git one
        assert "node_modules/foo/i.js" in files(c)[0]


@needs_git
def test_user_pattern_beats_builtin(tmp_path, app_repo, nm_repo):
    with outer(app_repo, tmp_path / "data") as c:
        started(c, app_repo)
        assert "desktop/venv/icon.icns" in files(c)[0]
        assert upd(c, {"add_rules": ["venv"]}).status_code == 200
        visible, hid = files(c)
        assert not any(p.startswith("desktop/venv/") for p in visible)  # your pattern hides tracked files
        assert hid["desktop/venv"]["reason"] == "user" and hid["desktop/venv"]["rule"] == "venv"
        assert rows(c)["desktop/venv"]["group"] == "user"
    with outer(nm_repo, tmp_path / "data2") as c:
        started(c, nm_repo)
        assert upd(c, {"add_rules": ["node_modules"]}).status_code == 200
        r = upd(c, {"show": ["node_modules/foo"]})
        assert r.status_code == 400 and "hidden by your rule" in r.json()["detail"]
        assert "node_modules/foo/i.js" not in files(c)[0]


@needs_git
def test_partial_builtin_not_a_git_row(tmp_path, nm_repo):
    with outer(nm_repo, tmp_path / "data") as c:
        started(c, nm_repo)
        assert upd(c, {"show": ["node_modules/foo"]}).status_code == 200
        rs = rows(c)
        assert "node_modules" not in rs
        assert rs["node_modules/foo"]["group"] == "builtin" and rs["node_modules/foo"]["visible"] is True
        assert rs["node_modules/bar"]["group"] == "builtin" and rs["node_modules/bar"]["visible"] is False
        assert rs["plans"]["group"] == "git" and rs["plans"]["visible"] is True


@needs_git
def test_index_change_refreshes_tracked(tmp_path, app_repo, monkeypatch):
    monkeypatch.setattr(watcher_mod, "INDEX_SETTLE_S", 0.0)
    r = app_repo
    with outer(r, tmp_path / "data") as c:
        store = started(c, r)
        write(r / "node_modules" / "keep.js", "k\n")
        g(r, "add", "node_modules/keep.js")
        g(r, "commit", "-q", "-m", "keep")
        assert "node_modules/keep.js" not in files(c)[0]
        got = []

        async def go():
            async def on_change(ch):
                got.append(ch)

            await _apply_batch(store, on_change, [(1, str(r / ".git" / "index"))], None)
            assert store._index_task is not None
            await store._index_task

        asyncio.run(go())  # forced past the 5 s throttle: a commit shows within a second
        assert "node_modules/keep.js" in files(c)[0]
        assert got and got[0].added == ["node_modules/keep.js"]
