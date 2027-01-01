"""The /api/seen* endpoints: config and CRUD, path refusals and bad bodies, namespacing by root and
root switches, the data-dir overlap refusal, the RootGate checks, and SSE."""

import json
import os
import threading

import httpx
import pytest
from deltadeck.config import Settings, save_state
from deltadeck.core.layout import SEEN_FILE
from deltadeck.roots import RootSwitcher
from helpers.fs import snapshot_fs
from helpers.roots import canon, outer, post
from helpers.seen import load, seen_post, snap
from helpers.server import free_port, start_server, stop_server, wait_until

# -- CRUD ----------------------------------------------------------------------------------------


def test_config_and_crud(c, tmp_path, two):
    a, _ = two
    before = snapshot_fs(a)
    cfg = c.get("/api/config").json()
    assert cfg["seen_enabled"] is True and cfg["root_path"] == c.root
    assert load(c) == {}
    r = seen_post(c, "commit", {"path": "a.md", "mtime": 1.5, "size": 6, "text": "alpha\n", "client": "t1"})
    assert r.status_code == 200, r.text
    rec = r.json()["record"]
    assert rec["path"] == "a.md" and rec["mtime"] == 1.5 and rec["size"] == 6 and rec["root"] == c.root
    assert rec["viewedAt"] > 0
    assert load(c)["a.md"]["mtime"] == 1.5
    s = snap(c, "a.md")
    assert s == {"path": "a.md", "mtime": 1.5, "size": 6, "viewedAt": rec["viewedAt"], "text": "alpha\n"}
    # text absent: snapshot left alone
    assert seen_post(c, "commit", {"path": "a.md", "mtime": 2, "size": 7}).status_code == 200
    assert load(c)["a.md"]["mtime"] == 2 and snap(c, "a.md")["text"] == "alpha\n"
    # text null: snapshot dropped
    assert seen_post(c, "commit", {"path": "a.md", "mtime": 3, "size": 7, "text": None}).status_code == 200
    assert snap(c, "a.md") is None and load(c)["a.md"]["mtime"] == 3
    # get
    r = seen_post(c, "get", {"paths": ["a.md", "docs/x.md", "../x", "a.md"]})
    assert [x["path"] for x in r.json()["records"]] == ["a.md"]
    # mark: records only, tree files only, snapshots kept
    seen_post(c, "commit", {"path": "docs/x.md", "mtime": 1, "size": 2, "text": "x\n"})
    r = seen_post(c, "mark", {"entries": [{"path": "docs/x.md", "mtime": 9, "size": 2},
                                          {"path": "gone.md", "mtime": 1, "size": 1},
                                          {"path": ".env", "mtime": 1, "size": 1}]})
    assert r.status_code == 200
    assert [x["path"] for x in r.json()["records"]] == ["docs/x.md"]
    assert load(c)["docs/x.md"]["mtime"] == 9 and snap(c, "docs/x.md")["text"] == "x\n"
    assert set(load(c)) == {"a.md", "docs/x.md"}
    # stored in the data dir, never in the root
    assert (tmp_path / "data" / SEEN_FILE).is_file()
    assert oct((tmp_path / "data" / SEEN_FILE).stat().st_mode & 0o777) == "0o600"
    assert snapshot_fs(a) == before


def test_commit_needs_a_visible_file(c):
    assert seen_post(c, "commit", {"path": "missing.md", "mtime": 1, "size": 1}).status_code == 404
    assert seen_post(c, "commit", {"path": "docs", "mtime": 1, "size": 1}).status_code == 400
    assert load(c) == {}


@pytest.mark.parametrize("bad", ["../alpha/a.md", "/etc/passwd", "a/../a.md", "./a.md", "docs//x.md",
                                 "docs/", ".env", "docs/.env.local", ".ENV.production", "a\\b", "", "a\0b",
                                 "node_modules/x.md"])
def test_path_refusals(c, bad):
    assert seen_post(c, "commit", {"path": bad, "mtime": 1, "size": 1, "text": "x"}).status_code in (400, 403)
    assert seen_post(c, "rename", {"from": "a.md", "to": bad}).status_code == 403
    assert seen_post(c, "rename", {"from": bad, "to": "a.md"}).status_code == 403
    r = c.get("/api/seen/snapshot", params={"root": c.root, "path": bad})
    assert r.status_code == 403
    assert seen_post(c, "get", {"paths": [bad]}).json()["records"] == []
    assert load(c) == {}


def test_bad_bodies(c):
    for body in ({"path": "a.md", "mtime": "x", "size": 1}, {"path": "a.md", "mtime": 1, "size": -1},
                 {"path": "a.md", "size": 1}, {"path": 5, "mtime": 1, "size": 1}):
        assert seen_post(c, "commit", body).status_code == 422, body
    r = post(c, "/api/seen/commit", {"path": "a.md", "mtime": 1, "size": 1})  # no root
    assert r.status_code == 422
    r = c.post("/api/seen/commit", content='{"root": %s, "path": "a.md", "mtime": NaN, "size": 1}'
               % json.dumps(c.root), headers={"Content-Type": "application/json", "X-Root-Token": c.root_token})
    assert r.status_code == 422
    assert post(c, "/api/seen/nope", {"root": c.root}).status_code == 404
    assert load(c) == {}


# -- namespacing and root switches ---------------------------------------------------------------

def test_roots_are_namespaced_and_switch(tmp_path, two):
    a, b = two
    dd = tmp_path / "data"
    save_state(str(dd), {"last_root": None, "recent": [canon(b)]})
    with outer(a, dd) as c:
        c.root = canon(a)
        seen_post(c, "commit", {"path": "a.md", "mtime": 1, "size": 1, "text": "A"})
        assert post(c, "/api/roots/switch", {"path": canon(b)}).status_code == 200
        # a stale tab still naming the old root is refused: nothing written into beta's history
        r = seen_post(c, "commit", {"path": "b.md", "mtime": 1, "size": 1})
        assert r.status_code == 409
        assert c.get("/api/seen", params={"root": canon(a)}).status_code == 409
        c.root = canon(b)
        assert load(c) == {}
        assert seen_post(c, "commit", {"path": "b.md", "mtime": 2, "size": 1, "text": "B"}).status_code == 200
        assert post(c, "/api/roots/switch", {"path": canon(a)}).status_code == 200
        c.root = canon(a)
        assert set(load(c)) == {"a.md"} and snap(c, "a.md")["text"] == "A"
    # survives a restart (on disk in the data dir)
    with outer(b, dd) as c:
        c.root = canon(b)
        assert set(load(c)) == {"b.md"}


def test_no_folder_mode(tmp_path):
    with outer(None, tmp_path / "data") as c:
        cfg = c.get("/api/config").json()
        assert cfg["no_root"] and cfg["seen_enabled"] is False
        c.root = "/x"
        assert c.get("/api/seen", params={"root": "/x"}).status_code == 409
        assert seen_post(c, "commit", {"path": "a.md", "mtime": 1, "size": 1}).status_code == 409


def test_lock_root_keeps_history(tmp_path, two):
    # Decision: --lock-root pins the folder, but the history is not the folder, so its writes stay allowed.
    a, b = two
    dd = tmp_path / "data"
    save_state(str(dd), {"last_root": None, "recent": [canon(b)]})
    with outer(a, dd, lock_root=True) as c:
        c.root = canon(a)
        assert c.get("/api/config").json()["seen_enabled"] is True
        assert seen_post(c, "commit", {"path": "a.md", "mtime": 1, "size": 1, "text": "A"}).status_code == 200
        assert seen_post(c, "mark", {"entries": [{"path": "docs/x.md", "mtime": 1, "size": 2}]}).status_code == 200
        assert seen_post(c, "rename", {"from": "docs/x.md", "to": "docs/z.md"}).status_code == 200
        assert seen_post(c, "get", {"paths": ["a.md"]}).json()["records"][0]["path"] == "a.md"
        assert set(load(c)) == {"a.md", "docs/z.md"}
        assert seen_post(c, "clear", {}).json()["cleared"] == 2
        # while every /api/roots POST is refused
        for op, body in (("switch", {"path": canon(b)}), ("pick", {}), ("forget", {"path": canon(b)})):
            r = post(c, f"/api/roots/{op}", body)
            assert r.status_code == 403 and "--lock-root" in r.json()["detail"], op
        assert c.get("/api/config").json()["root_path"] == canon(a)


def test_data_dir_overlap_disables(tmp_path, two):
    a, _ = two
    before = snapshot_fs(a)
    for dd in (a / ".data", tmp_path):  # data dir inside the root / root inside the data dir
        with outer(a, dd) as c:
            c.root = canon(a)
            assert c.get("/api/config").json()["seen_enabled"] is False
            assert c.get("/api/seen", params={"root": c.root}).status_code == 403
            for op, body in (("commit", {"path": "a.md", "mtime": 1, "size": 1, "text": "x"}),
                             ("mark", {"entries": [{"path": "a.md", "mtime": 1, "size": 1}]}),
                             ("rename", {"from": "a.md", "to": "b.md"}), ("get", {"paths": ["a.md"]}),
                             ("clear", {})):
                assert seen_post(c, op, body).status_code == 403, op
    assert snapshot_fs(a) == before
    assert not (tmp_path / SEEN_FILE).exists()


def test_unwritable_data_dir_disables(tmp_path, two):
    a, _ = two
    blocker = tmp_path / "file"
    blocker.write_text("not a dir")
    with outer(a, blocker / "data") as c:
        c.root = canon(a)
        assert c.get("/api/config").json()["seen_enabled"] is False
        assert c.get("/api/seen", params={"root": c.root}).status_code == 503


# -- the gate ------------------------------------------------------------------------------------

def test_gate(c):
    body = {"path": "a.md", "mtime": 1, "size": 1}
    c.sw.seen.commit(c.root, "a.md", 1, 1, "kept")  # a refused clear must not touch it
    for tok in (False, "wrong"):
        assert seen_post(c, "commit", body, token=tok).status_code == 403
        assert seen_post(c, "clear", {}, token=tok).status_code == 403
    for h in ({"Sec-Fetch-Site": "cross-site"}, {"Sec-Fetch-Site": "same-site"}, {"Origin": "http://evil.example"},
              {"Origin": "http://127.0.0.1:9999"}, {"Origin": "null"}, {"Content-Type": "text/plain"},
              {"Content-Type": "application/x-www-form-urlencoded"}):
        for op, b in (("commit", body), ("mark", {"entries": [body]}), ("rename", {"from": "a.md", "to": "z.md"}),
                      ("get", {"paths": ["a.md"]}), ("clear", {})):
            r = seen_post(c, op, b, **h)
            assert r.status_code == 403, (op, h)
            assert r.headers["content-security-policy"]
    assert seen_post(c, "commit", body, Host="evil.example").status_code == 400
    assert seen_post(c, "commit", body, **{"X-Forwarded-Host": "evil.example"}).status_code == 400
    h = {"Content-Type": "application/json", "X-Root-Token": c.root_token}
    assert c.put("/api/seen/commit", content="{}", headers=h).status_code == 405
    assert c.delete("/api/seen/commit", headers=h).status_code == 405
    assert c.delete("/api/seen/clear", headers=h).status_code == 405
    assert c.get("/api/seen/clear", params={"root": c.root}).status_code == 404
    assert seen_post(c, "clear", {}, Host="evil.example").status_code == 400
    assert set(load(c)) == {"a.md"} and snap(c, "a.md")["text"] == "kept"
    r = seen_post(c, "commit", body, **{"Sec-Fetch-Site": "same-origin", "Origin": "http://127.0.0.1:8765"})
    assert r.status_code == 200
    r = seen_post(c, "commit", body, Origin="http://localhost:3000")
    assert r.status_code == 200


def test_body_limit(c):
    h = {"Content-Type": "application/json", "X-Root-Token": c.root_token}
    big = json.dumps({"root": c.root, "path": "a.md", "mtime": 1, "size": 1, "text": "\u0001" * (2 * 1024 * 1024 + 1)})
    assert len(big) > 12 * 1024 * 1024
    r = c.post("/api/seen/commit", content=big + " " * (4 * 1024 * 1024), headers=h)
    assert r.status_code == 413
    # a full-size snapshot (2 MB of escaped control characters) fits
    ok = json.dumps({"root": c.root, "path": "a.md", "mtime": 1, "size": 1, "text": "\u0001" * (2 * 1024 * 1024)})
    assert c.post("/api/seen/commit", content=ok, headers=h).status_code == 200
    assert len(snap(c, "a.md")["text"]) == 2 * 1024 * 1024


# -- SSE -----------------------------------------------------------------------------------------

def test_events_published_to_the_root_store(c):
    q = c.sw.app.state.store.subscribe()
    seen_post(c, "commit", {"path": "a.md", "mtime": 1, "size": 1, "client": "tab-1"})
    seen_post(c, "mark", {"entries": [{"path": "docs/x.md", "mtime": 1, "size": 1}]})
    seen_post(c, "mark", {"entries": []})  # nothing written: no event
    assert q.get_nowait() == ("seen", {"paths": ["a.md"], "client": "tab-1"})
    assert q.get_nowait() == ("seen", {"paths": ["docs/x.md"], "client": None})
    assert q.empty()


def test_seen_event_on_the_sse_stream(tmp_path, two):
    a, _ = two
    port = free_port()
    sw = RootSwitcher(Settings.make(str(a), port=port, data_dir=str(tmp_path / "data"),
                                    ui_dir=str(tmp_path / "no-ui"), reconcile_interval=0, watch=False), picker=None)
    server, th = start_server(sw, port)
    base = f"http://127.0.0.1:{port}"
    lines: list[str] = []
    connected = threading.Event()
    try:
        wait_until(lambda: server.started, timeout=10)

        def listen():
            with httpx.Client(timeout=20) as client, client.stream("GET", f"{base}/api/events") as r:
                connected.set()
                for line in r.iter_lines():
                    lines.append(line)
                    if line.startswith("data:") and "seen" in "".join(lines[-2:]):
                        return

        lt = threading.Thread(target=listen, daemon=True)
        lt.start()
        assert connected.wait(10)
        tok = httpx.get(f"{base}/api/config").json()["root_token"]
        wait_until(lambda: sw.app.state.store.subscriber_count(), timeout=5)
        r = httpx.post(f"{base}/api/seen/commit", headers={"X-Root-Token": tok},
                       json={"root": canon(a), "path": "a.md", "mtime": 1, "size": 1, "client": "c9"})
        assert r.status_code == 200
        lt.join(10)
        assert "event: seen" in lines
        data = next(json.loads(x[5:]) for x in lines if x.startswith("data:"))
        assert data == {"paths": ["a.md"], "client": "c9"}
    finally:
        stop_server(server, th)
    assert not os.path.exists(a / SEEN_FILE)
