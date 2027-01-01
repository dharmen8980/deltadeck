"""Built-in ignore entries and per-path show / hide choices: how they rank against the ignore list and
the deny list, partial rescans, answering before the index or a big scan, and watcher events."""

import asyncio
import os

from deltadeck.config import DEFAULT_IGNORE
from deltadeck.hiding import limits as limits_mod
from deltadeck.hiding import service as service_mod
from helpers.fs import write
from helpers.hiding_api import drain, files, rows, search, state, upd
from helpers.roots import canon, outer
from helpers.server import wait_until
from helpers.store import apply_batch


def test_build_output_not_built_in(tmp_path, root):
    """The built-in list is kept basic: build output folders show unless you hide them."""
    for name in ("build", "dist", "out", "release", "target", "coverage", "*.pyc"):
        assert name not in DEFAULT_IGNORE
    write(root / "a.md", "a\n")
    write(root / "build" / "out.js", "b\n")
    write(root / "dist" / "main.js", "m\n")
    write(root / "pkg" / "__pycache__" / "m.cpython-312.pyc", "c\n")
    write(root / "pkg" / "m.pyc", "c\n")
    with outer(root, tmp_path / "data") as c:
        c.root = canon(root)
        visible, hid = files(c)
        assert visible == {"a.md", "build/out.js", "dist/main.js", "pkg/m.pyc"}
        assert set(hid) == {"pkg/__pycache__"} and hid["pkg/__pycache__"]["rule"] == "__pycache__"


def test_builtin_entries(c, tree):
    visible, hid = files(c)
    assert "venv/out.js" not in visible and hid["venv"] == {"path": "venv", "name": "venv", "dir": True,
                                                             "reason": "ignore", "rule": "venv"}
    assert rows(c)["venv"] == {"path": "venv", "name": "venv", "dir": True, "group": "builtin",
                                "visible": False, "rule": "venv"}
    r = upd(c, {"show": ["venv"]})
    assert r.json()["applied"]["shown"] == ["venv/out.js"] and r.json()["show"] == ["venv"]
    assert "venv" in c.get("/api/config").json()["ignore_patterns"]  # the list itself is unchanged
    assert "venv/out.js" in files(c)[0] and search(c, "zqbuildword") == ["venv/out.js"]
    assert c.get("/api/hidden", params={"path": "venv"}).status_code == 400  # visible now
    assert rows(c)["venv"] == {"path": "venv", "name": "venv", "dir": True, "group": "builtin",
                                "visible": True, "rule": "venv", "choice": "show"}
    r = upd(c, {"hide": ["VENV"]})  # unchecked: back to the default, nothing stored
    assert r.json()["applied"]["hidden"] == ["venv/out.js"] and search(c, "zqbuildword") == []
    assert r.json()["show"] == [] and r.json()["hide"] == []


def test_show_choice_beats_builtin(c, tree):
    write(tree / "node_modules" / "foo" / "i.js", "zqfooword\n")
    write(tree / "node_modules" / "bar" / "j.js", "j\n")
    store = c.sw.app.state.store
    store.full_scan()
    assert set(files(c)[1]) == {"venv", "node_modules", ".env"}
    r = upd(c, {"show": ["node_modules/foo"]})
    assert r.status_code == 200, r.text
    assert r.json()["applied"] == {"hidden": [], "shown": ["node_modules/foo/i.js"]}
    visible, hid = files(c)
    assert "node_modules/foo/i.js" in visible and "node_modules/p.js" not in visible
    assert {"node_modules", "node_modules/foo"} <= store.dirs and "node_modules/bar" not in store.dirs
    assert "node_modules" not in hid  # partial: shown with only the item
    assert hid["node_modules/bar"]["reason"] == "ignore" and hid["node_modules/p.js"]["reason"] == "ignore"
    assert search(c, "zqfooword") == ["node_modules/foo/i.js"]
    assert c.get("/api/hidden", params={"path": "node_modules"}).status_code == 400  # not a hidden folder
    rs = rows(c)
    assert rs["node_modules/foo"]["visible"] is True and rs["node_modules/foo"]["choice"] == "show"
    assert rs["node_modules/foo"]["group"] == "builtin" and rs["node_modules/bar"]["visible"] is False
    # unchecked: back to one row, no choice stored
    r = upd(c, {"hide": ["node_modules/foo"]})
    assert r.json()["applied"]["hidden"] == ["node_modules/foo/i.js"]
    assert r.json()["show"] == [] and r.json()["hide"] == []
    visible, hid = files(c)
    assert set(hid) == {"venv", "node_modules", ".env"} and not any(p.startswith("node_modules") for p in store.dirs)


def test_show_lifts_only_the_path(c, tree):
    write(tree / "venv" / "node_modules" / "q.js", "q\n")
    write(tree / "venv" / "sub" / "z.js", "z\n")
    c.sw.app.state.store.full_scan()
    r = upd(c, {"show": ["venv"]})
    assert sorted(r.json()["applied"]["shown"]) == ["venv/out.js", "venv/sub/z.js"]
    visible, hid = files(c)
    assert {"venv/out.js", "venv/sub/z.js"} <= visible and "venv/node_modules/q.js" not in visible
    assert hid["venv/node_modules"]["reason"] == "ignore" and hid["venv/node_modules"]["rule"] == "node_modules"
    assert rows(c)["venv/node_modules"]["visible"] is False


def test_show_beats_ignore_flag_at_path(tmp_path, tree):
    with outer(tree, tmp_path / "data", ignore=["venv", "*.bak"]) as c:
        c.root = canon(tree)
        assert state(c)["extra"] == ["venv", "*.bak"]
        hid = files(c)[1]
        assert hid["venv"] == {"path": "venv", "name": "venv", "dir": True, "reason": "ignore", "rule": "venv",
                                "extra": True}
        assert rows(c)["venv"]["extra"] is True
        assert "*.bak" in c.get("/api/config").json()["ignore_patterns"]
        r = upd(c, {"show": ["venv"]})
        assert r.status_code == 200 and r.json()["applied"]["shown"] == ["venv/out.js"]
        assert "venv/out.js" in files(c)[0]
        assert rows(c)["venv"] == {"path": "venv", "name": "venv", "dir": True, "group": "builtin",
                                    "visible": True, "rule": "venv", "extra": True, "choice": "show"}


def test_deny_wins(c, tree):
    r = upd(c, {"show": [".env"]})
    assert r.status_code == 400 and r.json()["detail"] == ".env is protected" and r.json()["path"] == ".env"
    write(tree / "docs" / ".env.local", "S=1\n")
    r = upd(c, {"show": ["docs"], "hide": []})  # a visible folder: no-op
    assert r.status_code == 200 and r.json()["show"] == []
    r = upd(c, {"show": ["docs/.env.local"]})
    assert r.status_code == 400 and "protected" in r.json()["detail"]
    r = upd(c, {"show": [".git"]})
    assert r.status_code == 400 and "never shown" in r.json()["detail"]
    r = upd(c, {"hide": [".env", ".git"]})  # already hidden: nothing stored
    assert r.status_code == 200 and r.json()["hide"] == [] and r.json()["applied"] == {"hidden": [], "shown": []}
    # a protected name inside a shown folder stays protected
    write(tree / "venv" / ".env.local", "k\n")
    c.sw.app.state.store.full_scan()
    assert upd(c, {"show": ["venv"]}).status_code == 200
    visible, hid = files(c)
    assert "venv/out.js" in visible and hid["venv/.env.local"]["reason"] == "deny"
    assert state(c)["version"] == 1


def test_hide_inside_shown(c):
    assert upd(c, {"show": ["venv"]}).status_code == 200
    r = upd(c, {"hide": ["venv/out.js"]})
    assert r.json()["applied"]["hidden"] == ["venv/out.js"]
    assert r.json()["show"] == ["venv"] and r.json()["hide"] == ["venv/out.js"]
    hid = files(c)[1]
    assert "venv" in c.sw.app.state.store.dirs and hid["venv/out.js"]["choice"] == "hide"
    assert rows(c)["venv/out.js"]["group"] == "user"


def test_hide_drops_choices_below(c):
    assert upd(c, {"show": ["venv"]}).status_code == 200
    assert upd(c, {"hide": ["venv/out.js", "docs/old/x.md"]}).status_code == 200
    r = upd(c, {"hide": ["venv", "docs"]})
    s = r.json()
    assert s["show"] == [] and s["hide"] == ["docs"]  # venv is hidden by default: no choice needed
    visible, hid = files(c)
    assert hid["venv"]["reason"] == "ignore" and hid["docs"]["choice"] == "hide"
    assert not any(p.startswith(("venv/", "docs/")) for p in visible)


def test_show_inside_user_hidden_folder_is_400(c):
    assert upd(c, {"hide": ["docs"]}).status_code == 200
    r = upd(c, {"show": ["docs/old/x.md"]})
    assert r.status_code == 400 and r.json()["path"] == "docs/old/x.md"
    assert r.json()["detail"] == "docs/old/x.md is inside docs, hidden by your rule; show that first"
    assert upd(c, {"show": ["docs"], "add_rules": ["old"]}).status_code == 200
    r = upd(c, {"show": ["docs/old/sub"]})
    assert r.status_code == 400 and "inside docs/old" in r.json()["detail"] and r.json()["rule"] == "old"
    assert state(c)["show"] == [] and state(c)["hide"] == []


def test_reapply_partial_rescan(c, tree, monkeypatch):
    write(tree / "venv" / "sub" / "deep.js", "zqdeepword\n")
    write(tree / "venv" / "sub2" / "z.js", "z\n")
    store = c.sw.app.state.store
    store.full_scan()
    scanned = []
    orig = os.scandir

    def counting(p=".", *a, **kw):
        scanned.append(os.fsdecode(p))
        return orig(p, *a, **kw)

    monkeypatch.setattr(os, "scandir", counting)
    r = upd(c, {"show": ["venv/sub/deep.js"]})
    monkeypatch.setattr(os, "scandir", orig)
    assert r.json()["applied"] == {"hidden": [], "shown": ["venv/sub/deep.js"]}
    root = os.path.realpath(c.root)
    rels = {os.path.relpath(os.path.realpath(p), root) for p in scanned if os.path.realpath(p).startswith(root)}
    assert rels <= {"venv", "venv/sub"}, rels  # only the new parts are walked
    visible, hid = files(c)
    assert "venv/sub/deep.js" in visible and {"venv", "venv/sub"} <= store.dirs
    assert hid["venv/out.js"]["reason"] == "ignore" and hid["venv/sub2"]["reason"] == "ignore"
    assert "venv" not in hid and "venv/sub" not in hid
    assert search(c, "zqdeepword") == ["venv/sub/deep.js"]


def _gate(monkeypatch, obj, name):
    """Hold obj.name (called in a worker thread) until the returned Event is set."""
    import threading

    gate, entered = threading.Event(), threading.Event()
    orig = getattr(obj, name)

    def held(*a, **kw):
        entered.set()
        assert gate.wait(20)
        return orig(*a, **kw)

    monkeypatch.setattr(obj, name, held)
    return gate, entered


def test_update_answers_before_the_search_index(c, monkeypatch):
    """The search index reads newly shown files in the background: the answer does not wait."""
    index = c.sw.app.state.index
    gate, entered = _gate(monkeypatch, index, "apply_change")
    try:
        r = upd(c, {"show": ["venv"]})
        assert r.status_code == 200 and r.json()["applied"] == {"hidden": [], "shown": ["venv/out.js"]}
        assert "venv/out.js" in files(c)[0]
        assert entered.wait(10)  # applying, held
        assert [x["path"] for x in c.get("/api/search", params={"q": "zqbuildword"}).json()["content"]] == []
    finally:
        gate.set()
    assert search(c, "zqbuildword") == ["venv/out.js"]


def test_update_answers_before_a_big_scan(c, monkeypatch):
    """Past SETTLE_WAIT_S the answer says "pending": the settings are saved and installed (state,
    verdicts), the tree follows with a "change" event."""
    monkeypatch.setattr(limits_mod, "SETTLE_WAIT_S", 0.0)
    hiding, store = c.sw.app.state.hiding, c.sw.app.state.store
    q = store.subscribe()
    gate, entered = _gate(monkeypatch, hiding, "_settle_sync")
    try:
        r = upd(c, {"show": ["venv"], "client": "tab-1"})
        assert r.status_code == 200, r.text
        assert r.json()["applied"] == {"hidden": [], "shown": [], "pending": True}
        assert r.json()["show"] == ["venv"] and state(c)["show"] == ["venv"]
        assert store.verdict("venv/out.js").kind == "visible"  # reads follow at once
        assert entered.wait(10) and "venv/out.js" not in files(c)[0]
        events = drain(q)
        assert [e[1]["client"] for e in events if isinstance(e, tuple) and e[0] == "hiding"] == ["tab-1"]
        assert not any(isinstance(e, dict) for e in events)
        # a second update meanwhile: settled together with the first one
        r = upd(c, {"hide": ["docs/old"]})
        assert r.json()["applied"]["pending"] is True
    finally:
        gate.set()
    wait_until(lambda: "venv/out.js" in files(c)[0] and "docs/old/x.md" not in files(c)[0], timeout=10)
    wait_until(lambda: not store.hiding_pending() and not hiding._tasks, timeout=10)
    changes = [e for e in drain(q) if isinstance(e, dict)]
    assert sum("venv/out.js" in e["added"] for e in changes) == 1
    assert sum("docs/old/x.md" in e["deleted"] for e in changes) == 1
    assert search(c, "zqbuildword") == ["venv/out.js"] and search(c, "zqoldword") == []
    assert rows(c)["docs/old"]["visible"] is False


def test_items_settle_a_pending_update(c, monkeypatch):
    """The Hidden files dialog lists what the tree will hold, also right after a pending update."""
    store = c.sw.app.state.store
    monkeypatch.setattr(service_mod.Hiding, "settle_after_update",
                        lambda self, wait=None: asyncio.sleep(0, {"hidden": [], "shown": [], "pending": True}))
    assert upd(c, {"hide": ["docs/old"]}).json()["applied"]["pending"] is True
    assert store.hiding_pending()
    assert rows(c)["docs/old"]["visible"] is False and not store.hiding_pending()
    assert "docs/old/x.md" not in files(c)[0]


def test_watcher_events_follow_the_rules(c, tree):
    store = c.sw.app.state.store
    assert upd(c, {"hide": ["docs/old"]}).status_code == 200
    write(tree / "docs" / "old" / "late.md", "x\n")
    assert asyncio.run(apply_batch(store, [tree / "docs" / "old" / "late.md"])) == []
    assert upd(c, {"show": ["docs/old"]}).json()["applied"]["shown"] == [
        "docs/old/late.md", "docs/old/sub/y.py", "docs/old/x.md"]
    write(tree / "docs" / "old" / "later.md", "y\n")
    got = asyncio.run(apply_batch(store, [tree / "docs" / "old" / "later.md"]))
    assert got and got[0].added == ["docs/old/later.md"]
    # inside a partial folder: the shown item is followed, the rest is not
    assert upd(c, {"show": ["venv/new"]}).status_code == 200
    write(tree / "venv" / "new" / "n.js", "n\n")
    write(tree / "venv" / "other.js", "o\n")
    got = asyncio.run(apply_batch(store, [tree / "venv" / "new" / "n.js", tree / "venv" / "other.js"]))
    assert [ch.added for ch in got] == [["venv/new/n.js"]]
    assert store.hidden["venv/other.js"].reason == "ignore"
