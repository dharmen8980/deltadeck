"""The /api/roots gate and --lock-root."""

import json

from deltadeck.config import save_state
from helpers.roots import FakePicker, canon, outer, post, tree_files


def test_gate(tmp_path, two):
    a, b = two
    save_state(str(tmp_path / "data"), {"last_root": None, "recent": [canon(b)]})
    with outer(a, tmp_path / "data", port=8765) as c:
        body = {"path": canon(b)}
        assert post(c, "/api/roots/switch", body, token=False).status_code == 403
        assert post(c, "/api/roots/switch", body, token="wrong").status_code == 403
        r = c.post("/api/roots/switch", content=json.dumps(body), headers=[
            ("Content-Type", "application/json"), ("X-Root-Token", c.root_token), ("X-Root-Token", c.root_token)])
        assert r.status_code == 403
        for h in ({"Sec-Fetch-Site": "cross-site"}, {"Sec-Fetch-Site": "same-site"}, {"Sec-Fetch-Site": "none"},
                  {"Origin": "http://evil.example"}, {"Origin": "http://127.0.0.1:9999"}, {"Origin": "null"},
                  {"Content-Type": "text/plain"}, {"Content-Type": "application/x-www-form-urlencoded"}):
            r = post(c, "/api/roots/switch", body, **h)
            assert r.status_code == 403, h
            assert r.headers["content-security-policy"]
        assert post(c, "/api/roots/switch", body, Host="evil.example").status_code == 400
        assert post(c, "/api/roots/switch", body, **{"X-Forwarded-Host": "evil.example"}).status_code == 400
        h = {"Content-Type": "application/json", "X-Root-Token": c.root_token}
        assert c.put("/api/roots/switch", content="{}", headers=h).status_code == 405
        assert c.delete("/api/roots/forget", headers=h).status_code == 405
        r = c.post("/api/roots/switch", content=b"{" + b" " * 70000 + b"}", headers=h)
        assert r.status_code == 413
        assert tree_files(c) == {"a.md"}  # nothing switched
        assert c.get("/api/roots").json()["current"] == canon(a)
        # allowed: same-origin, viewer and dev-server origins
        r = post(c, "/api/roots/switch", body, **{"Sec-Fetch-Site": "same-origin", "Origin": "http://127.0.0.1:8765"})
        assert r.status_code == 200
        r = post(c, "/api/roots/switch", {"path": canon(a)}, Origin="http://localhost:3000")
        assert r.status_code == 200
        assert post(c, "/api/roots/nope").status_code == 404
        # inner-app /api/config: token only for same-site requests
        assert c.get("/api/config").json()["root_token"] == c.root_token
        assert "root_token" not in c.get("/api/config", headers={"Origin": "http://evil.example"}).json()


def test_lock_root(tmp_path, two):
    a, b = two
    save_state(str(tmp_path / "data"), {"last_root": None, "recent": [canon(b)]})
    with outer(a, tmp_path / "data", picker=FakePicker(str(b)), lock_root=True) as c:
        cfg = c.get("/api/config").json()
        assert cfg["root_switch_enabled"] is False
        assert c.get("/api/roots").json()["switch_enabled"] is False
        tok = c.sw.token
        for p, body in (("/api/roots/pick", {}), ("/api/roots/switch", {"path": canon(b)}),
                        ("/api/roots/forget", {"path": canon(b)})):
            r = post(c, p, body, token=tok)
            assert r.status_code == 403 and "disabled" in r.json()["detail"], p
        assert c.sw.picker.calls == 0
        assert tree_files(c) == {"a.md"}
