"""The tree's hidden count, the Hidden files listing (/api/hiding/items) and counts
(/api/hiding/count): groups, caps, budgets, symlinks and .git."""

import os

from deltadeck.hiding import items as items_mod
from deltadeck.hiding import listing as listing_mod
from helpers.fs import write
from helpers.hiding import write_hiding
from helpers.hiding_api import counts, files, items, state, upd
from helpers.roots import canon, outer


def test_tree_hidden_count(c, tmp_path, tree):
    t = c.get("/api/tree").json()
    assert t["hidden_count"] == 3 and "hidden" not in t  # venv, node_modules, .env
    assert upd(c, {"add_rules": ["*.log"]}).status_code == 200
    assert c.get("/api/tree").json()["hidden_count"] == 5
    with outer(tree, tmp_path / "data2", allow_reveal=False) as c2:
        assert c2.get("/api/tree").json()["hidden_count"] == 2  # no deny items


def test_tree_hidden_param_ignored(c):
    plain = c.get("/api/tree").json()
    t = c.get("/api/tree", params={"hidden": "1"}).json()
    assert t == plain and "hidden" not in t


def test_items_groups_and_sort(c):
    assert upd(c, {"add_rules": ["*.log"], "hide": ["docs/old"], "show": ["node_modules/p.js"]}).status_code == 200
    body = items(c)
    assert body["root"] == c.root and body["version"] == 1 and body["hide_git"] is False
    assert body["truncated"] is False and body["git_available"] is False
    got = [(r["group"], r["path"], r["visible"]) for r in body["rows"]]
    assert got == [("builtin", "node_modules/p.js", True), ("builtin", "venv", False),
                   ("user", "docs/old", False), ("user", "sub/y.log", False), ("user", "x.log", False),
                   ("deny", ".env", False)]
    r = {x["path"]: x for x in body["rows"]}
    assert r["node_modules/p.js"] == {"path": "node_modules/p.js", "name": "p.js", "dir": False, "group": "builtin",
                                      "visible": True, "rule": "node_modules", "choice": "show",
                                      "kind": "code", "ext": "js"}
    assert r["x.log"]["rule"] == "*.log" and "choice" not in r["x.log"]
    assert r[".env"] == {"path": ".env", "name": ".env", "dir": False, "group": "deny", "visible": False,
                         "kind": r[".env"]["kind"], "ext": r[".env"]["ext"]}


def test_items_no_deny_with_no_reveal(tmp_path, tree):
    with outer(tree, tmp_path / "data", allow_reveal=False) as c:
        c.root = canon(tree)
        assert {r["group"] for r in items(c)["rows"]} == {"builtin"}
        assert counts(c, ".env", "venv") == {"venv": {"files": 1, "more": False}}


def test_items_cap(c, monkeypatch):
    monkeypatch.setattr(items_mod, "ITEMS_MAX", 2)
    body = items(c)
    assert body["truncated"] is True and [r["path"] for r in body["rows"]] == ["node_modules", "venv"]


def test_count_cap(c, tree, monkeypatch):
    big = tree / "venv" / "big"
    big.mkdir()
    for i in range(listing_mod.COUNT_CAP + 1):
        (big / f"f{i}").write_bytes(b"")
    assert counts(c, "venv/big", "node_modules", "venv/out.js") == {
        "venv/big": {"files": listing_mod.COUNT_CAP, "more": True},
        "node_modules": {"files": 1, "more": False}, "venv/out.js": {"files": 1, "more": False}}
    monkeypatch.setattr(listing_mod, "COUNT_CAP", 3)
    for n in range(3):
        write(tree / "node_modules" / f"m{n}.js", "m\n")  # 4 files
    write(tree / "venv" / "three" / "a", "")
    write(tree / "venv" / "three" / "s" / "b", "")
    write(tree / "venv" / "three" / "c", "")
    assert counts(c, "node_modules", "venv/three") == {"node_modules": {"files": 3, "more": True},
                                                        "venv/three": {"files": 3, "more": False}}


def test_count_budget_null(c, tree, monkeypatch):
    for n in range(10):
        write(tree / "node_modules" / f"m{n}.js", "m\n")
    monkeypatch.setattr(listing_mod, "COUNT_BUDGET_ENTRIES", 5)
    assert counts(c, "node_modules", "venv", "venv/out.js") == {
        "node_modules": None, "venv": None, "venv/out.js": {"files": 1, "more": False}}


def test_count_no_symlink_follow(c, tree):
    os.symlink(tree / "docs", tree / "node_modules" / "docs-link")
    os.symlink(tree / "a.md", tree / "node_modules" / "a-link.md")
    os.symlink(tree / "missing", tree / "node_modules" / "dangling")
    assert counts(c, "node_modules") == {"node_modules": {"files": 2, "more": False}}  # p.js, a-link.md


def test_count_skips_git_dir(c, tree):
    write(tree / "venv" / ".git" / "objects" / "x", "x\n")
    write(tree / "venv" / ".deltadeck-tmp-1", "t\n")
    write(tree / "venv" / "deep" / ".git" / "HEAD", "h\n")
    write(tree / "venv" / ".env", "S=1\n")  # denied names count while they can be revealed
    assert counts(c, "venv") == {"venv": {"files": 2, "more": False}}


def test_count_refused_path_omitted(c):
    assert counts(c, ".git", "missing", "venv", "a/../b", ".deltadeck-tmp-x") == {"venv": {"files": 1, "more": False}}
    assert counts(c, ".env") == {".env": {"files": 1, "more": False}}  # reveal is on
    for params in ({"root": c.root}, {"root": c.root, "path": [f"p{i}" for i in range(51)]}):
        assert c.get("/api/hiding/count", params=params).status_code == 400


def test_hiding_on_disk_before_start(tmp_path, tree):
    write_hiding(tree, tmp_path / "data", rules=["/docs"], show=["venv"], hide=["a.md"])
    with outer(tree, tmp_path / "data") as c:
        c.root = canon(tree)
        visible, hid = files(c)
        assert "venv/out.js" in visible and not any(p.startswith("docs/") for p in visible)
        assert hid["docs"]["reason"] == "user" and hid["docs"]["rule"] == "/docs"
        assert hid["a.md"]["choice"] == "hide" and "a.md" not in visible



def test_redundant_show_choices_pruned(tmp_path, tree):
    """Show choices that no longer change anything (say, under an entry dropped from the built-in list)
    are harmless while saved and dropped on the next update."""
    write(tree / "build" / "out.js", "b\n")
    write(tree / "venv" / "lib" / "x.py", "x\n")
    show = ["build", "build/out.js", "docs/keep.md", "node_modules/p.js", "venv/lib", "x.log", "docs/old/x.md"]
    write_hiding(tree, tmp_path / "data", rules=["*.log"], show=show, hide=["docs/old"])
    with outer(tree, tmp_path / "data") as c:
        c.root = canon(tree)
        visible, hid = files(c)
        assert {"build/out.js", "docs/keep.md", "node_modules/p.js", "venv/lib/x.py", "x.log"} <= visible
        assert "docs/old/x.md" not in visible and hid["docs/old"]["choice"] == "hide"
        r = upd(c, {"add_rules": ["*.tmp"]})
        assert r.status_code == 200, r.text
        # kept: each still lifts a hide (built-in, your pattern) or waits inside a folder you hid
        assert sorted(r.json()["show"]) == ["docs/old/x.md", "node_modules/p.js", "venv/lib", "x.log"]
        assert state(c)["show"] == r.json()["show"]
        visible = files(c)[0]
        assert {"build/out.js", "docs/keep.md", "node_modules/p.js", "venv/lib/x.py", "x.log"} <= visible
