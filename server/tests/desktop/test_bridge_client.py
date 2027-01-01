"""Desktop mode (--desktop) against a fake bridge: the bridge env, the desktop setting, and the
folder picker (success, cancel, errors, timeouts, /api/roots/pick)."""

import asyncio
import os
import time

import pytest
from deltadeck.config import Settings, settings_from_args
from deltadeck.desktop import BridgeClient, bridge_picker, check_bridge
from deltadeck.roots import PickerError, RootSwitcher
from fastapi.testclient import TestClient
from helpers.bridge import TOKEN, FakeBridge
from helpers.server import free_port

# -- bridge env / settings ----------------------------------------------------------------------


def test_check_bridge():
    assert check_bridge("http://127.0.0.1:5000", TOKEN) is None
    assert check_bridge("http://127.0.0.1:5000/", TOKEN) is None
    for bad in ("", "https://127.0.0.1:5000", "http://localhost:5000", "http://127.0.0.1", "http://10.0.0.1:5000",
                "http://127.0.0.1:5000/x", "http://u:p@127.0.0.1:5000", "http://127.0.0.1:99999", "not a url"):
        assert check_bridge(bad, TOKEN), bad
    assert check_bridge("http://127.0.0.1:5000", "")
    assert check_bridge("http://127.0.0.1:5000", "short")
    assert check_bridge("http://127.0.0.1:5000", "x" * 20 + "\r\nX-Evil: 1")
    with pytest.raises(ValueError):
        BridgeClient("http://example.com:80", TOKEN)
    assert TOKEN not in repr(BridgeClient("http://127.0.0.1:5000", TOKEN))


def test_settings_desktop_flag(tmp_path):
    env = {"DELTADECK_BRIDGE_URL": "http://127.0.0.1:5000", "DELTADECK_BRIDGE_TOKEN": TOKEN}
    s = settings_from_args(["--desktop", "--data-dir", str(tmp_path)], env=env)
    assert s.desktop and s.bridge_url == env["DELTADECK_BRIDGE_URL"] and s.bridge_token == TOKEN
    assert TOKEN not in repr(s)
    s = settings_from_args(["--data-dir", str(tmp_path)], env={**env, "DELTADECK_DESKTOP": "1"})
    assert s.desktop
    s = settings_from_args(["--data-dir", str(tmp_path)], env=env)  # not desktop: bridge env ignored
    assert not s.desktop and s.bridge_url == "" and s.bridge_token == ""


# -- picker --------------------------------------------------------------------------------------

def test_picker_success_and_cancel(tmp_path):
    answers = [(200, {"path": str(tmp_path)}), (200, {"path": None}), (200, {"path": "relative/x"})]
    with FakeBridge(lambda p, b: answers.pop(0)) as br:
        pick = bridge_picker(br.client())
        assert asyncio.run(pick()) == str(tmp_path)
        req = br.requests[0]
        assert req["path"] == "/pick" and req["body"] == {"prompt": "Choose a folder to view"}
        assert req["headers"]["Content-Type"] == "application/json"
        assert asyncio.run(pick()) is None
        with pytest.raises(PickerError):
            asyncio.run(pick())


def test_picker_409_auth_and_unreachable():
    with FakeBridge(lambda p, b: (409, {"detail": "busy"})) as br:
        with pytest.raises(PickerError) as ei:
            asyncio.run(bridge_picker(br.client())())
        assert ei.value.status == 409
        with pytest.raises(PickerError) as ei:
            asyncio.run(bridge_picker(br.client("w" * 43))())
        assert ei.value.status == 500 and "token" in str(ei.value)
    with pytest.raises(PickerError):  # nobody listening
        asyncio.run(bridge_picker(BridgeClient(f"http://127.0.0.1:{free_port()}", TOKEN))())


def test_picker_timeout_is_cancel():
    def slow(p, b):
        time.sleep(1.5)
        return 200, {"path": "/tmp"}

    with FakeBridge(slow) as br:
        t0 = time.monotonic()
        assert asyncio.run(bridge_picker(br.client(), timeout=0.3)()) is None
        assert time.monotonic() - t0 < 1.2


def test_roots_pick_through_bridge(tmp_path):
    a = tmp_path / "a"
    a.mkdir()
    with FakeBridge(lambda p, b: (409, {})) as br:
        s = Settings.make(None, data_dir=str(tmp_path / "data"), ui_dir=str(tmp_path / "no-ui"), watch=False,
                          reconcile_interval=0)
        sw = RootSwitcher(s, picker=bridge_picker(br.client()))
        with TestClient(sw, base_url="http://127.0.0.1") as c:
            tok = c.get("/api/config").json()["root_token"]
            h = {"Content-Type": "application/json", "X-Root-Token": tok}
            r = c.post("/api/roots/pick", content="{}", headers=h)
            assert r.status_code == 409  # the shell already shows a dialog
            br.answer = lambda p, b: (200, {"path": str(a)})
            r = c.post("/api/roots/pick", content="{}", headers=h)
            assert r.status_code == 200 and r.json()["current"] == sw.current
            assert os.path.samefile(sw.current, a)
