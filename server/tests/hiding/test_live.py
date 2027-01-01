"""Hiding and showing live: folders, own rules, name globs."""

from helpers.fs import write
from helpers.hiding_api import drain, files, rows, search, upd


def test_hide_and_unhide_a_folder_live(c):
    store = c.sw.app.state.store
    q = store.subscribe()
    assert search(c, "zqoldword") == ["docs/old/x.md"]
    r = upd(c, {"hide": ["docs/old"], "client": "tab-1"})
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["hide"] == ["docs/old"] and body["rules"] == [] and body["version"] == 1
    assert body["applied"] == {"hidden": ["docs/old/sub/y.py", "docs/old/x.md"], "shown": []}
    events = drain(q)
    change = next(e for e in events if isinstance(e, dict))
    assert sorted(change["deleted"]) == ["docs/old/sub/y.py", "docs/old/x.md"] and change["hidden_changed"]
    hiding = [e for e in events if isinstance(e, tuple) and e[0] == "hiding"]
    assert len(hiding) == 1 and hiding[0][1]["hide"] == ["docs/old"] and hiding[0][1]["client"] == "tab-1"
    assert events.index(change) < events.index(hiding[0])  # "change" first
    visible, hid = files(c)
    assert not any(p.startswith("docs/old") for p in visible) and "docs/keep.md" in visible
    assert hid["docs/old"] == {"path": "docs/old", "name": "old", "dir": True, "reason": "user", "choice": "hide"}
    assert search(c, "zqoldword") == []
    listing = c.get("/api/hidden", params={"path": "docs/old"}).json()
    assert listing["reason"] == "user"
    assert {e["name"]: (e["reason"], e.get("rule"), e.get("choice")) for e in listing["entries"]} == {
        "sub": ("user", None, None), "x.md": ("user", None, None)}
    assert rows(c)["docs/old"] == {"path": "docs/old", "name": "old", "dir": True, "group": "user",
                                   "visible": False, "choice": "hide"}
    # checked again: the choice goes away (no show is stored)
    r = upd(c, {"show": ["docs/old"]})
    assert r.json()["applied"] == {"hidden": [], "shown": ["docs/old/sub/y.py", "docs/old/x.md"]}
    assert r.json()["hide"] == [] and r.json()["show"] == []
    events = drain(q)
    change = next(e for e in events if isinstance(e, dict))
    assert sorted(change["added"]) == ["docs/old/sub/y.py", "docs/old/x.md"]
    assert "docs/old/x.md" in files(c)[0] and "docs/old" not in files(c)[1]
    assert search(c, "zqoldword") == ["docs/old/x.md"]
    assert store.dirs >= {"docs/old", "docs/old/sub"}


def test_checking_own_rule_removes_it(c):
    assert upd(c, {"hide": ["a.md"]}).json()["applied"]["hidden"] == ["a.md"]
    assert files(c)[1]["a.md"]["choice"] == "hide"
    r = upd(c, {"show": ["A.md"]})  # matched folded
    assert r.json()["hide"] == [] and r.json()["show"] == [] and r.json()["applied"]["shown"] == ["a.md"]
    assert "a.md" in files(c)[0]
    r = upd(c, {"show": ["a.md"]})  # visible already: nothing stored
    assert r.json()["show"] == [] and r.json()["applied"] == {"hidden": [], "shown": []}


def test_name_glob_rule(c, tree):
    r = upd(c, {"add_rules": ["*.log"]})
    assert r.json()["applied"]["hidden"] == ["sub/y.log", "x.log"]
    visible, hid = files(c)
    assert "x.log" not in visible and hid["x.log"]["rule"] == "*.log" and hid["sub/y.log"]["reason"] == "user"
    assert search(c, "zqlogword") == []
    write(tree / "sub" / "new.log", "n\n")
    ch = c.sw.app.state.store.apply_scopes(["sub/new.log"])  # what the watcher reports
    assert ch is not None and ch.added == [] and c.sw.app.state.store.hidden["sub/new.log"].rule == "*.log"
    assert c.get("/api/file", params={"path": "x.log"}).json()["hidden"] == "user"
    assert c.get("/api/content", params={"path": "x.log"}).json()["text"] == "zqlogword\n"  # still readable
    # one item shown although the pattern matches it
    r = upd(c, {"show": ["x.log"]})
    assert r.json()["applied"]["shown"] == ["x.log"] and r.json()["show"] == ["x.log"]
    assert rows(c)["x.log"] == {"path": "x.log", "name": "x.log", "dir": False, "group": "user", "visible": True,
                                "rule": "*.log", "choice": "show", "kind": "text", "ext": "log"}
    r = upd(c, {"remove_rules": ["*.LOG"]})  # matched by folded text
    assert r.json()["applied"]["shown"] == ["sub/new.log", "sub/y.log"] and r.json()["rules"] == []
