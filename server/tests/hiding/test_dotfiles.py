"""Dotfiles: hidden by default (tracked ones too), shown one by one, the hide_dot header and saved
setting."""

import json
import os
from pathlib import Path

import pytest
from deltadeck.config import Settings
from deltadeck.hiding import HidingPrefs, load_prefs, prefs_path
from helpers.fs import write
from helpers.git import g, needs_git
from helpers.hiding_api import files, items, rows, search, started, state, upd
from helpers.roots import canon, outer


@pytest.fixture
def dot_repo(tmp_path):
    """Tracked dotfiles (.github, .gitignore) next to untracked ones, an ignore-list .venv and .env."""
    r = tmp_path / "dots"
    r.mkdir()
    g(r, "init", "-q", "-b", "main")
    write(r / ".gitignore", "build/\n")
    write(r / ".github" / "workflows" / "ci.yml", "name: zqciword\n")
    write(r / ".github" / "CODEOWNERS", "* @a\n")
    write(r / "a.md", "a\n")
    write(r / "sub" / ".eslintrc", "{}\n")
    g(r, "add", "-A")
    g(r, "commit", "-q", "-m", "first")
    write(r / ".claude" / "settings.json", "{}\n")
    write(r / ".venv" / "x.py", "x\n")
    write(r / ".env", "SECRET=1\n")
    return r


@needs_git
def test_dotfiles_hidden_by_default(tmp_path, dot_repo):
    with outer(dot_repo, tmp_path / "data", allow_edit=True) as c:
        started(c, dot_repo)
        visible, hid = files(c)
        assert visible == {"a.md"}, visible
        # tracked or not, a name starting with "." is hidden; the ignore list and deny keep their reasons
        assert {p: h["reason"] for p, h in hid.items()} == {
            ".gitignore": "dot", ".github": "dot", ".claude": "dot", "sub/.eslintrc": "dot",
            ".venv": "ignore", ".env": "deny"}
        assert "rule" not in hid[".github"]
        assert search(c, "zqciword") == []
        rs = rows(c)
        assert rs[".github"] == {"path": ".github", "name": ".github", "dir": True, "group": "dot", "visible": False}
        assert rs[".venv"]["group"] == "builtin" and rs[".env"]["group"] == "deny"
        assert ".gitignore" not in {f["path"] for f in c.get("/api/git/status").json()["files"]}
        # opened: readable and editable, marked
        meta = c.get("/api/file", params={"path": ".github/workflows/ci.yml"}).json()
        assert meta["hidden"] == "dot"
        cur = c.get("/api/content", params={"path": ".github/workflows/ci.yml"}).json()
        tok = c.get("/api/config").json()["edit_token"]
        r = c.put("/api/edit/file", json={"path": ".github/workflows/ci.yml", "content": "name: x\n",
                                          "base_sha256": cur["sha256"]}, headers={"X-Edit-Token": tok})
        assert r.status_code == 200, r.text
        assert c.get("/api/file", params={"path": ".env"}).status_code == 403
        assert c.get("/api/hidden", params={"path": ".github"}).json()["reason"] == "dot"


@needs_git
def test_show_one_dotfile(tmp_path, dot_repo):
    with outer(dot_repo, tmp_path / "data") as c:
        started(c, dot_repo)
        r = upd(c, {"show": [".github/workflows/ci.yml"]})
        assert r.status_code == 200, r.text
        assert r.json()["applied"]["shown"] == [".github/workflows/ci.yml"]
        visible, hid = files(c)
        assert visible == {"a.md", ".github/workflows/ci.yml"}, visible
        assert hid[".github/CODEOWNERS"]["reason"] == "dot"  # the folder above is only kept, not shown
        assert search(c, "zqciword") == [".github/workflows/ci.yml"]
        assert rows(c)[".github/workflows/ci.yml"]["group"] == "dot"
        assert upd(c, {"show": [".env"]}).status_code == 400  # deny still wins


@needs_git
def test_hide_dot_header(tmp_path, dot_repo):
    with outer(dot_repo, tmp_path / "data") as c:
        started(c, dot_repo)
        assert upd(c, {"show": [".claude"]}).status_code == 200
        r = upd(c, {"hide_dot": False})  # the header: all dotfiles, also future ones
        assert r.status_code == 200, r.text
        assert r.json()["hide_dot"] is False and r.json()["show"] == []  # choices on dotfiles dropped
        visible, hid = files(c)
        assert {".gitignore", ".github/workflows/ci.yml", ".claude/settings.json", "sub/.eslintrc"} <= visible
        assert {p: h["reason"] for p, h in hid.items()} == {".venv": "ignore", ".env": "deny"}
        rs = rows(c)
        assert rs[".github"] == {"path": ".github", "name": ".github", "dir": True, "group": "dot", "visible": True}
        assert rs["sub/.eslintrc"]["group"] == "dot" and ".github/workflows" not in rs  # topmost only
        assert items(c)["hide_dot"] is False
        # one unchecked: hidden by a choice, still in the dot group
        assert upd(c, {"hide": [".claude"]}).status_code == 200
        assert rows(c)[".claude"] == {"path": ".claude", "name": ".claude", "dir": True, "group": "dot",
                                      "visible": False, "choice": "hide"}
        r = upd(c, {"hide_dot": True})
        assert r.json()["hide"] == [] and files(c)[0] == {"a.md"}
        assert upd(c, {"hide_dot": "no"}).status_code == 422
    prefs = load_prefs(Settings.make(str(dot_repo), data_dir=str(tmp_path / "data")))
    assert prefs == HidingPrefs(hide_dot=True)


def test_hide_dot_saved_and_old_files_default_on(tmp_path, tree):
    dd = tmp_path / "data"
    write(tree / ".vscode" / "s.json", "{}\n")
    s = Settings.make(str(tree), data_dir=str(dd))
    os.makedirs(s.store_dir, exist_ok=True)
    with open(prefs_path(s), "w") as f:
        json.dump({"version": 2, "root": s.root, "hide_git": False, "rules": [], "show": [], "hide": []}, f)
    assert load_prefs(s).hide_dot is True  # written before hide_dot: on
    with outer(tree, dd) as c:
        c.root = canon(tree)
        assert ".vscode/s.json" not in files(c)[0]
        assert upd(c, {"hide_dot": False}).status_code == 200
    assert json.loads(Path(prefs_path(s)).read_text())["hide_dot"] is False
    with outer(tree, dd) as c:  # survives a restart
        c.root = canon(tree)
        assert state(c)["hide_dot"] is False and ".vscode/s.json" in files(c)[0]
