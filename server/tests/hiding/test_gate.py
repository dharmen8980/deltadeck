"""The /api/hiding* gate: methods, tokens, no-folder mode, bad updates, removed fields, limits,
read-only and --lock-root."""

import json

import pytest
from deltadeck.hiding import MAX_CHOICES, MAX_PATHS, MAX_RULES
from helpers.fs import snapshot_fs
from helpers.hiding_api import files, items, state, upd
from helpers.roots import canon, outer, post


def test_gate(c, tree):
    body = {"add_rules": ["*.log"]}
    for tok in (False, "wrong"):
        assert upd(c, body, token=tok).status_code == 403
    for h in ({"Sec-Fetch-Site": "cross-site"}, {"Sec-Fetch-Site": "same-site"}, {"Origin": "http://evil.example"},
              {"Origin": "null"}, {"Content-Type": "text/plain"}):
        r = upd(c, body, **h)
        assert r.status_code == 403, h
    assert upd(c, body, Host="evil.example").status_code == 400
    h = {"Content-Type": "application/json", "X-Root-Token": c.root_token}
    big = json.dumps({"root": c.root, "add_rules": ["x" * 500] * 100, "pad": "y" * 70000})
    assert c.post("/api/hiding/update", content=big, headers=h).status_code == 413
    assert c.put("/api/hiding/update", content="{}", headers=h).status_code == 405
    for route, params in (("/api/hiding", {}), ("/api/hiding/items", {}), ("/api/hiding/count", {"path": "venv"})):
        r = c.get(route, params={"root": c.root, **params}, headers={"Sec-Fetch-Site": "cross-site"})
        assert r.status_code == 403, route
        r = c.get(route, params={"root": c.root, **params}, headers={"Origin": "http://evil.example"})
        assert r.status_code == 403, route
        assert c.get(route, params={"root": "/elsewhere", **params}).status_code == 409, route
    assert state(c)["rules"] == []  # nothing got through
    assert "x.log" in files(c)[0]
    # wrong root / no folder
    assert post(c, "/api/hiding/update", {"root": "/elsewhere", **body}).status_code == 409
    r = upd(c, body, **{"Sec-Fetch-Site": "same-origin", "Origin": "http://127.0.0.1:8765"})
    assert r.status_code == 200


def test_no_folder(tmp_path):
    with outer(None, tmp_path / "data") as c:
        for route in ("/api/hiding", "/api/hiding/items"):
            r = c.get(route, params={"root": "/x"})
            assert r.status_code == 409 and r.json()["detail"] == "no folder selected"
        assert c.get("/api/hiding/count", params={"root": "/x", "path": "a"}).status_code == 409
        r = post(c, "/api/hiding/update", {"root": "/x", "hide_git": True})
        assert r.status_code == 409 and r.json()["detail"] == "no folder selected"
        cfg = c.get("/api/config").json()
        assert cfg["hiding_enabled"] is False and "hide_git" not in cfg


def test_bad_updates(c):
    for body, frag in (({}, "nothing"), ({"add_rules": ["*"]}, "everything"), ({"add_rules": ["a/../b"]}, "'..'"),
                       ({"hide": ["."]}, "path"), ({"hide": [""]}, "path"), ({"show": ["../x"]}, "path"),
                       ({"hide": ["a\\b"]}, "path"), ({"show": ["/a.md"]}, "path")):
        r = upd(c, body)
        assert r.status_code == 400, (body, r.text)
        assert frag in r.json()["detail"], (body, r.json())
    r = upd(c, {"add_rules": ["ok", "a\0b"]})
    assert r.json()["rule"] == "a\0b" and state(c)["rules"] == []  # all or nothing
    r = upd(c, {"hide": ["a.md"], "show": ["../x"]})
    assert r.status_code == 400 and r.json()["path"] == "../x" and state(c)["hide"] == []
    assert upd(c, {"add_rules": [f"r{i}" for i in range(101)]}).status_code == 422
    assert upd(c, {"hide_git": "yes"}).status_code == 422
    assert upd(c, {"show": "venv"}).status_code == 422
    for i in range(MAX_RULES // 100):
        assert upd(c, {"add_rules": [f"zz{i}-{j}" for j in range(100)]}).status_code == 200
    r = upd(c, {"add_rules": ["one-too-many"]})
    assert r.status_code == 400 and "500" in r.json()["detail"]
    r = upd(c, {"remove_rules": ["nope"]})  # unknown: a no-op
    assert r.status_code == 200 and r.json()["applied"] == {"hidden": [], "shown": []}


@pytest.mark.parametrize("body", [{"builtin": {"venv": False}}, {"hide_paths": ["docs/old"]}, {"future": 1}])
def test_update_rejects_removed_fields(c, body):
    r = upd(c, body)
    assert r.status_code == 422, r.text
    assert state(c)["version"] == 0


def test_limits(c):
    r = upd(c, {"hide": [f"p{i}" for i in range(MAX_PATHS + 1)]})
    assert r.status_code == 400 and str(MAX_PATHS) in r.json()["detail"]
    r = upd(c, {"hide": [f"p{i}" for i in range(300)], "show": [f"q{i}" for i in range(201)]})
    assert r.status_code == 400
    r = upd(c, {"show": ["venv"], "hide": ["VENV"]})
    assert r.status_code == 400 and "show and hide" in r.json()["detail"] and r.json()["path"] == "venv"
    for i in range(MAX_CHOICES // MAX_PATHS):
        r = upd(c, {"hide": [f"n{i}-{j}.md" for j in range(MAX_PATHS)]})
        assert r.status_code == 200, r.text
    r = upd(c, {"hide": ["one-more.md"]})
    assert r.status_code == 400 and str(MAX_CHOICES) in r.json()["detail"]
    assert len(state(c)["hide"]) == MAX_CHOICES


def test_read_only_and_lock_root(tmp_path, tree):
    before = snapshot_fs(tree)
    with outer(tree, tmp_path / "data", lock_root=True) as c:  # allow_edit is off: read-only
        c.root = canon(tree)
        assert c.get("/api/config").json()["edit_enabled"] is False
        r = upd(c, {"hide": ["docs/old"], "show": ["venv"], "add_rules": ["*.log"]})
        assert r.status_code == 200, r.text
        s = state(c)
        assert s["hide"] == ["docs/old"] and s["show"] == ["venv"]
        visible, _ = files(c)
        assert "docs/old/x.md" not in visible and "venv/out.js" in visible
        assert items(c)["rows"]
    assert snapshot_fs(tree) == before
