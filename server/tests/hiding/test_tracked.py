"""Built-in entries never hide git-tracked files: untracked built-in folders hide whole, new commits,
the tracked query and the ignore flag."""

import asyncio
import os

from deltadeck.hiding import tracked as tracked_mod
from helpers.fs import write
from helpers.git import g, needs_git
from helpers.hiding_api import drain, files, items, rows, search, started, upd
from helpers.roots import outer
from helpers.store import apply_batch


@needs_git
def test_builtin_never_hides_tracked_files(tmp_path, app_repo):
    r = app_repo
    write(r / "desktop" / "venv" / "icon.icns", "icns changed\n")
    with outer(r, tmp_path / "data", allow_edit=True) as c:
        store = started(c, r)
        t = c.get("/api/tree").json()
        visible = {f["path"] for f in t["files"]}
        assert {"desktop/venv/icon.icns", "desktop/venv/entitlements.plist"} <= visible
        assert "desktop/venv" in t["dirs"] and not any("pyinstaller" in p for p in visible)
        hid = files(c)[1]
        assert hid["desktop/venv/pyinstaller"] == {"path": "desktop/venv/pyinstaller", "name": "pyinstaller",
                                                    "dir": True, "reason": "ignore", "rule": "venv"}
        assert hid["node_modules"]["rule"] == "node_modules"
        assert rows(c)["desktop/venv/pyinstaller"]["group"] == "builtin"
        assert search(c, "zqentword") == ["desktop/venv/entitlements.plist"] and search(c, "zqtocword") == []
        meta = c.get("/api/file", params={"path": "desktop/venv/icon.icns"}).json()
        assert "hidden" not in meta
        assert c.get("/api/file", params={"path": "desktop/venv/pyinstaller/x.toc"}).json()["hidden"] == "ignore"
        st = {f["path"]: f for f in c.get("/api/git/status").json()["files"]}
        assert st["desktop/venv/icon.icns"]["status"] == "M" and "desktop/venv/pyinstaller/x.toc" not in st
        head = c.get("/api/git/file", params={"path": "desktop/venv/icon.icns"}).json()
        assert head["head"]["text"] == "icns\n" and head["status"] == "M"
        # editable like any other file; a new (untracked) file there would be hidden
        tok = c.get("/api/config").json()["edit_token"]
        h = {"X-Edit-Token": tok}
        cur = c.get("/api/content", params={"path": "desktop/venv/entitlements.plist"}).json()
        resp = c.put("/api/edit/file", json={"path": "desktop/venv/entitlements.plist", "content": "<plist/>\n",
                                             "base_sha256": cur["sha256"]}, headers=h)
        assert resp.status_code == 200, resp.text
        resp = c.put("/api/edit/file", json={"path": "desktop/venv/new.txt", "content": "n\n"}, headers=h)
        assert resp.status_code == 403 and "ignore list: venv" in resp.json()["detail"]
        assert c.post("/api/edit/mkdir", json={"path": "docs/node_modules"}, headers=h).status_code == 403
        assert store.hidden["node_modules"].reason == "ignore"


@needs_git
def test_untracked_built_in_folder_hidden_whole(tmp_path, app_repo, monkeypatch):
    scanned = []
    orig = os.scandir

    def counting(p=".", *a, **kw):
        scanned.append(os.fsdecode(p))
        return orig(p, *a, **kw)

    monkeypatch.setattr(os, "scandir", counting)
    with outer(app_repo, tmp_path / "data") as c:
        store = started(c, app_repo)
        monkeypatch.setattr(os, "scandir", orig)
        hid = files(c)[1]
        assert hid["node_modules"] == {"path": "node_modules", "name": "node_modules", "dir": True, "reason": "ignore", "rule": "node_modules"}
        assert not [p for p in hid if p.startswith("node_modules/")]
        assert not [d for d in store.dirs if d == "node_modules" or d.startswith("node_modules/")]
        assert not [p for p in scanned if os.sep + "node_modules" in p], scanned  # never walked
        assert [x["path"] for x in items(c)["rows"] if x["path"].startswith("node_modules")] == ["node_modules"]


@needs_git
def test_new_commit_shows_after_pass(tmp_path, app_repo, monkeypatch):
    r = app_repo
    with outer(r, tmp_path / "data") as c:
        store = started(c, r)
        q = store.subscribe()
        write(r / "node_modules" / "keep.js", "zqkeepword\n")
        g(r, "add", "node_modules/keep.js")
        g(r, "commit", "-q", "-m", "keep")
        store.apply_scopes(["node_modules/keep.js"])  # what the watcher reports: still hidden
        assert "node_modules/keep.js" not in files(c)[0]
        items(c)  # within TRACKED_EVERY_S of the open: not asked again yet
        assert "node_modules/keep.js" not in files(c)[0]
        monkeypatch.setattr(tracked_mod, "TRACKED_EVERY_S", 0.0)
        items(c)
        visible, hid = files(c)
        assert "node_modules/keep.js" in visible and "node_modules" not in hid and hid["node_modules/a"]["reason"] == "ignore"
        change = next(e for e in drain(q) if isinstance(e, dict))
        assert change["added"] == ["node_modules/keep.js"] and change["hidden_changed"]
        # and the backstop pass (Store.refresh_ignored) notices a removal
        g(r, "rm", "-q", "--cached", "node_modules/keep.js")
        g(r, "commit", "-q", "-m", "drop")
        store.refresh_ignored()
        visible, hid = files(c)
        assert "node_modules/keep.js" not in visible and hid["node_modules"]["reason"] == "ignore"


@needs_git
def test_tracked_query_once_at_open(tmp_path, app_repo, monkeypatch):
    calls = []
    orig = tracked_mod.tracked_keep

    def counting(*a, **kw):
        calls.append(1)
        return orig(*a, **kw)

    monkeypatch.setattr(tracked_mod, "tracked_keep", counting)
    with outer(app_repo, tmp_path / "data") as c:
        store = started(c, app_repo)
        assert len(calls) == 1
        for n in range(3):
            write(app_repo / f"n{n}.md", "n\n")
            asyncio.run(apply_batch(store, [app_repo / f"n{n}.md", app_repo / "desktop" / "venv" / "icon.icns"]))
        assert upd(c, {"add_rules": ["*.tmp"]}).status_code == 200  # throttled too
        assert len(calls) == 1


@needs_git
def test_ignore_flag_not_lifted_by_tracked(tmp_path, app_repo):
    with outer(app_repo, tmp_path / "data", ignore=["venv"]) as c:
        started(c, app_repo)
        visible, hid = files(c)
        assert not any(p.startswith("desktop/venv/") for p in visible)  # --ignore hides tracked files too
        assert hid["desktop/venv"] == {"path": "desktop/venv", "name": "venv", "dir": True, "reason": "ignore",
                                        "rule": "venv", "extra": True}
        assert upd(c, {"show": ["desktop/venv"]}).status_code == 200  # one item can still be shown
        assert "desktop/venv/icon.icns" in files(c)[0]
