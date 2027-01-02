"""Runtime folder switching (RootSwitcher): startup resolution, no-folder mode, edit mode per root,
lifespan and SSE of replaced apps, and concurrency."""

import asyncio
import json
import os
import stat
import threading
import time

import httpx
import pytest
from deltadeck import cli
from deltadeck.api.config_payload import config_payload
from deltadeck.config import Settings, load_state, save_state, settings_from_args
from deltadeck.roots import RootSwitcher
from helpers.fs import write
from helpers.roots import FakePicker, canon, outer, post
from helpers.server import free_port, start_server, stop_server, wait_until

# -- startup resolution --------------------------------------------------------------------------


def test_resolution_order(tmp_path, two):
    a, b = two
    dd = tmp_path / "data"
    save_state(str(dd), {"last_root": canon(b), "recent": [canon(b)]})
    env = {"DELTADECK_DATA_DIR": str(dd)}
    s = settings_from_args(["--root", str(a)], env={**env, "DELTADECK_ROOT": str(b)})
    assert (s.root, s.root_source) == (canon(a), "cli")
    s = settings_from_args([], env={**env, "DELTADECK_ROOT": str(a)})
    assert (s.root, s.root_source) == (canon(a), "env")
    s = settings_from_args([], env=env)
    assert (s.root, s.root_source) == (canon(b), "state")
    os.rename(b, tmp_path / "gone")  # remembered folder no longer exists -> no root
    s = settings_from_args([], env=env)
    assert (s.root, s.root_source) == (None, "")
    assert settings_from_args(["--data-dir", str(tmp_path / "empty")], env={}).root is None
    assert settings_from_args(["--lock-root", "--root", str(a)], env={}).lock_root
    assert settings_from_args(["--root", str(a)], env={"DELTADECK_LOCK_ROOT": "1"}).lock_root
    assert not settings_from_args(["--root", str(a)], env={}).lock_root


def test_state_file_malformed_and_mode(tmp_path):
    dd = tmp_path / "data"
    dd.mkdir()
    (dd / "state.json").write_text("{not json")
    assert load_state(str(dd)) == {"last_root": None, "recent": []}
    (dd / "state.json").write_text(json.dumps({"last_root": "relative", "recent": ["/x", 3, "rel", "/x"]}))
    assert load_state(str(dd)) == {"last_root": None, "recent": ["/x"]}
    save_state(str(dd), {"last_root": "/x", "recent": [f"/r{i}" for i in range(15)]})
    assert stat.S_IMODE(os.stat(dd / "state.json").st_mode) == 0o600
    st = load_state(str(dd))
    assert st["last_root"] == "/x" and len(st["recent"]) == 10
    assert not [n for n in os.listdir(dd) if n != "state.json"]  # no temp files left behind


def test_cli_root_recorded_in_state(tmp_path, two):
    a, _ = two
    dd = tmp_path / "data"
    with outer(a, dd) as c:
        assert c.get("/api/roots").json()["current"] == canon(a)
    st = load_state(str(dd))
    assert st == {"last_root": canon(a), "recent": [canon(a)]}
    s = settings_from_args([], env={"DELTADECK_DATA_DIR": str(dd)})
    assert s.root == canon(a)


def test_cli_exits(tmp_path, monkeypatch):
    monkeypatch.setattr(cli.uvicorn, "run", lambda *a, **k: pytest.fail("must not serve"))
    with pytest.raises(SystemExit, match="root folder not found"):
        cli.main(["--root", str(tmp_path / "missing"), "--data-dir", str(tmp_path / "d")])
    monkeypatch.delenv("DELTADECK_ROOT", raising=False)
    with pytest.raises(SystemExit, match="--lock-root needs a folder"):
        cli.main(["--lock-root", "--data-dir", str(tmp_path / "d")])
    served = {}
    monkeypatch.setattr(cli.uvicorn, "run", lambda app, **k: served.setdefault("app", app))
    cli.main(["--data-dir", str(tmp_path / "d"), "--port", "9999"])  # no root: still starts
    assert isinstance(served["app"], RootSwitcher) and served["app"].base.root is None


# -- no-folder mode ------------------------------------------------------------------------------

def test_no_root_mode(tmp_path):
    ui = tmp_path / "ui"
    write(ui / "index.html", "<html>INDEX</html>")
    write(ui / "print.html", "<html>PRINT</html>")
    with outer(None, tmp_path / "data", ui_dir=str(ui)) as c:
        cfg = c.get("/api/config")
        assert cfg.headers["cache-control"] == "no-store"
        cfg = cfg.json()
        assert cfg["no_root"] is True and cfg["root_name"] is None and cfg["root_path"] is None
        assert cfg["repo_prefix"] == "" and cfg["edit_enabled"] is False and "version" in cfg
        assert cfg["root_switch_enabled"] is True and cfg["root_token"]
        for p in ("/api/tree", "/api/events", "/api/search?q=x", "/api/file?path=a"):
            r = c.get(p)
            assert r.status_code == 409 and r.json() == {"detail": "no folder selected"}, p
        assert post(c, "/api/edit/mkdir", {"path": "x"}).status_code == 409
        assert c.post("/api/tree").status_code == 405  # SecurityMiddleware still refuses
        r = c.get("/api/roots")
        assert r.status_code == 200 and r.headers["cache-control"] == "no-store"
        assert r.json() == {"current": None, "recent": [], "picker_available": False, "switch_enabled": True}
        assert "INDEX" in c.get("/").text and "PRINT" in c.get("/print").text
        h = c.get("/").headers
        assert "default-src 'self'" in h["content-security-policy"] and h["x-content-type-options"] == "nosniff"
        assert post(c, "/api/roots/pick").status_code == 501  # no picker on this machine
        assert c.get("/api/roots", headers={"Host": "evil.example"}).status_code == 400
        assert c.get("/api/config", headers={"X-Forwarded-Host": "evil.example"}).status_code == 400
        assert "root_token" not in c.get("/api/config", headers={"Sec-Fetch-Site": "cross-site"}).json()



def test_no_root_config_matches_root_config(tmp_path):
    """The no-folder /api/config has the same keys as a folder's (built by one function), desktop included."""
    root = tmp_path / "docs"
    write(root / "a.md", "# a\n")
    with outer(None, tmp_path / "d1") as c:
        none_cfg = c.get("/api/config").json()
    with outer(root, tmp_path / "d2") as c:
        root_cfg = c.get("/api/config").json()
    assert none_cfg["desktop"] is False and root_cfg["desktop"] is False
    assert set(none_cfg) == set(root_cfg)
    assert none_cfg["no_root"] is True and root_cfg["no_root"] is False
    # End to end with no folder; with a folder, desktop=True needs a live Electron bridge (PDF renderer).
    with outer(None, tmp_path / "d3", desktop=True) as c:
        assert c.get("/api/config").json()["desktop"] is True
    s = Settings.make(None, data_dir=str(tmp_path / "d4"), desktop=True)
    assert config_payload(s, root_present=False, editor=None, git_enabled=False)["desktop"] is True


# -- edit mode -----------------------------------------------------------------------------------

def test_edit_mode_per_root(tmp_path, two):
    a, b = two
    dd = tmp_path / "data"
    inside = tmp_path / "holder"
    (inside / "data").mkdir(parents=True)
    with outer(a, dd, picker=FakePicker(str(b), str(tmp_path), str(inside / "data" / "x")), allow_edit=True) as c:
        cfg = c.get("/api/config").json()
        tok_a = cfg["edit_token"]
        r = c.post("/api/edit/mkdir", json={"path": "new"}, headers={"X-Edit-Token": tok_a})
        assert r.status_code == 200 and (a / "new").is_dir()
        store_a = c.sw.app.state.settings.store_dir
        assert post(c, "/api/roots/pick").status_code == 200
        cfg = c.get("/api/config").json()
        assert cfg["edit_enabled"] and cfg["root_path"] == canon(b) and cfg["edit_token"] != tok_a
        assert c.post("/api/edit/mkdir", json={"path": "n2"}, headers={"X-Edit-Token": tok_a}).status_code == 403
        r = c.post("/api/edit/delete", json={"path": "b.md"}, headers={"X-Edit-Token": cfg["edit_token"]})
        assert r.status_code == 200 and not (b / "b.md").exists()
        store_b = c.sw.app.state.settings.store_dir
        assert store_a != store_b and os.path.dirname(store_a) == os.path.dirname(store_b)
        assert os.listdir(os.path.join(store_b, "trash"))
        assert not os.path.isdir(os.path.join(store_a, "trash")) or not os.listdir(os.path.join(store_a, "trash"))
        # a root that contains the data dir opens read-only, saying why
        assert post(c, "/api/roots/pick").status_code == 200
        cfg = c.get("/api/config").json()
        assert cfg["root_path"] == canon(tmp_path) and not cfg["edit_enabled"] and "edit_token" not in cfg
        assert "overlaps this folder" in cfg["edit_off_reason"]
        r = post(c, "/api/roots/pick")  # missing folder
        assert r.status_code == 400


def test_data_dir_inside_root_read_only_not_persisted(tmp_path):
    root = tmp_path / "r"
    write(root / "x.md", "x")
    with outer(root, root / ".data") as c:
        assert c.get("/api/roots").json()["current"] == canon(root)
        assert {f["path"] for f in c.get("/api/tree").json()["files"]} == {"x.md"}
    assert not (root / ".data").exists()  # read-only never writes inside the root


# -- lifespan / SSE / concurrency ----------------------------------------------------------------

def test_switch_ends_old_sse_and_lifespan_real_server(tmp_path, two):
    a, b = two
    dd = tmp_path / "data"
    save_state(str(dd), {"last_root": None, "recent": [canon(b)]})
    port = free_port()
    sw = RootSwitcher(Settings.make(str(a), port=port, data_dir=str(dd), ui_dir=str(dd) + "-no-ui",
                                    reconcile_interval=0.5, watch=False), picker=None)
    retired = []
    sw.on_retire = retired.append
    server, th = start_server(sw, port)
    base = f"http://127.0.0.1:{port}"
    try:
        wait_until(lambda: server.started, timeout=10)
        old_app = sw.app
        ended = threading.Event()
        connected = threading.Event()

        def listen():
            with httpx.Client(timeout=20) as client, client.stream("GET", f"{base}/api/events") as r:
                assert r.status_code == 200
                connected.set()
                for _ in r.iter_lines():
                    pass
            ended.set()

        lt = threading.Thread(target=listen, daemon=True)
        lt.start()
        assert connected.wait(10)
        tok = httpx.get(f"{base}/api/config").json()["root_token"]
        r = httpx.post(f"{base}/api/roots/switch", json={"path": canon(b)}, headers={"X-Root-Token": tok})
        assert r.status_code == 200
        assert ended.wait(10), "old SSE stream did not end"
        assert old_app.state.closing.is_set()
        assert sw.app is not old_app and retired[-1].app is old_app
        assert retired[-1]._task.done() and old_app.state.index._stopped.is_set()
        # the new app is live: reconcile picks up a new file, SSE works again
        assert {f["path"] for f in httpx.get(f"{base}/api/tree").json()["files"]} == {"b.md"}
        write(b / "late.md", "x")
        wait_until(lambda: "late.md" in {f["path"] for f in httpx.get(f"{base}/api/tree").json()["files"]})
        write(a / "ignored.md", "x")
        time.sleep(1.2)
        assert "ignored.md" not in {e.path for e in old_app.state.store.all_entries()}  # old loops stopped
    finally:
        stop_server(server, th)
    assert not th.is_alive()
    assert sw.inner is None


def test_switches_are_serialised(tmp_path):
    roots = []
    for i in range(4):
        r = tmp_path / f"r{i}"
        write(r / f"f{i}.md", "x")
        roots.append(canon(r))
    s = Settings.make(roots[0], data_dir=str(tmp_path / "data"), ui_dir=str(tmp_path / "no-ui"),
                      watch=False, reconcile_interval=0)
    sw = RootSwitcher(s, picker=None)
    retired = []
    sw.on_retire = retired.append
    active = {"n": 0, "max": 0}
    orig = sw._start

    async def slow_start(settings):
        active["n"] += 1
        active["max"] = max(active["max"], active["n"])
        await asyncio.sleep(0.05)
        try:
            return await orig(settings)
        finally:
            active["n"] -= 1

    sw._start = slow_start

    async def main():
        await sw.startup()
        res = await asyncio.gather(*[sw.switch_to(p) for p in roots[1:]])
        assert res == roots[1:]
        assert active["max"] == 1
        assert sw.current == roots[-1]
        assert all(i._task.done() for i in retired) and len(retired) == 3
        assert not sw.inner._task.done()
        await sw.shutdown()
        assert sw.inner is None

    asyncio.run(main())
    assert load_state(str(tmp_path / "data"))["recent"] == list(reversed(roots))


def test_switched_away_index_stops_and_is_freed(tmp_path, two):
    from deltadeck.search import SearchIndex
    a, b = two
    with outer(a, tmp_path / "data") as c:
        c.sw._remember(canon(b))
        idx = c.sw.app.state.index
        wait_until(lambda: not idx.indexing)
        assert idx.status()["indexed_files"] > 0 and idx.location == "data"
        assert post(c, "/api/roots/switch", {"path": canon(b)}).status_code == 200
        assert idx._stopped.is_set() and idx._db is None and idx._lock_fd is None
        assert idx.search("x")["content"] == []
        assert not hasattr(c.sw, "retired")  # stopped apps are not kept by the switcher
    # a stopped index abandons its build instead of reading the whole old tree
    from deltadeck.fs.guard import PathGuard
    from deltadeck.tree import Store
    store = Store(PathGuard(Settings.make(str(a), data_dir=str(tmp_path / "data"))))
    store.full_scan()
    idx = SearchIndex(store, 1 << 20)
    tmp = idx._tmp_dir
    assert idx.location == "temp" and os.path.isdir(tmp)
    idx.stop()
    idx.build()
    assert idx.status()["indexed_files"] == 0 and not idx.indexing
    assert not os.path.exists(tmp)  # the temporary index is deleted


def test_control_handlers_run_on_event_loop(tmp_path):
    import inspect

    with outer(None, tmp_path / "data") as c:
        eps = [r.endpoint for r in c.sw.control.routes if hasattr(r, "endpoint") and r.path.startswith("/api")]
        assert eps and all(inspect.iscoroutinefunction(e) for e in eps)  # sync ones would race on self.state


def test_root_holding_data_dir_opens_read_only(tmp_path, monkeypatch):
    dd = tmp_path / "data"
    inside = dd / "docs"
    write(inside / "x.md", "x")
    save_state(str(dd), {"last_root": canon(inside), "recent": [canon(inside)]})
    served = {}
    monkeypatch.setattr(cli.uvicorn, "run", lambda app, **k: served.setdefault("app", app))
    monkeypatch.delenv("DELTADECK_ROOT", raising=False)
    cli.main(["--data-dir", str(dd)])
    base = served["app"].base
    assert base.root == canon(inside) and base.allow_edit  # base stays editable for other folders
    assert not base.editable().allow_edit and "overlaps this folder" in base.editable().edit_off_reason
