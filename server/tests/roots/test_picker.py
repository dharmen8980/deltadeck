"""Pick, switch and forget folders through the picker (one dialog at a time), and the dialog runner."""

import asyncio
import threading

import pytest
from deltadeck.config import load_state, save_state
from helpers.roots import FakePicker, canon, outer, post, tree_files
from helpers.server import wait_until


def test_pick_switch_forget(tmp_path, two):
    a, b = two
    pk = FakePicker(str(b), None)
    with outer(None, tmp_path / "data", picker=pk) as c:
        assert c.get("/api/roots").json()["picker_available"] is True
        r = post(c, "/api/roots/pick")
        assert r.status_code == 200 and r.json() == {"cancelled": False, "current": canon(b)}
        assert r.headers["cache-control"] == "no-store"
        assert tree_files(c) == {"b.md"}
        cfg = c.get("/api/config").json()
        assert cfg["no_root"] is False and cfg["root_path"] == canon(b) and cfg["root_name"] == "beta"
        assert cfg["root_token"] == c.root_token  # the token belongs to the outer layer
        r = post(c, "/api/roots/pick")  # cancelled
        assert r.status_code == 200 and r.json() == {"cancelled": True}
        assert c.get("/api/roots").json()["current"] == canon(b)

    # restart: b is remembered; a is recent only via the CLI
    with outer(a, tmp_path / "data", picker=FakePicker()) as c:
        assert tree_files(c) == {"a.md"}
        info = c.get("/api/roots").json()
        assert info["current"] == canon(a) and info["recent"] == [canon(a), canon(b)]
        r = post(c, "/api/roots/switch", {"path": canon(b)})
        assert r.status_code == 200 and r.json() == {"current": canon(b)}
        assert tree_files(c) == {"b.md"}
        wait_until(lambda: c.get("/api/search?q=zqbetaword").json()["content"])
        assert not c.get("/api/search?q=zqalphaword").json()["content"]
        assert c.get("/api/roots").json()["recent"] == [canon(b), canon(a)]
        # arbitrary paths are refused, even existing ones
        for p in (str(tmp_path), "/", str(a) + "/../alpha", canon(a) + "/"):
            r = post(c, "/api/roots/switch", {"path": p})
            assert r.status_code == 403, p
        assert tree_files(c) == {"b.md"}
        assert post(c, "/api/roots/switch", {}).status_code == 422
        # forget
        assert post(c, "/api/roots/forget", {"path": canon(b)}).status_code == 400  # current
        r = post(c, "/api/roots/forget", {"path": canon(a)})
        assert r.status_code == 200 and r.json()["recent"] == [canon(b)]
        assert post(c, "/api/roots/switch", {"path": canon(a)}).status_code == 403
    assert load_state(str(tmp_path / "data"))["recent"] == [canon(b)]


def test_missing_recent_dropped(tmp_path, two):
    a, b = two
    dd = tmp_path / "data"
    save_state(str(dd), {"last_root": None, "recent": [canon(b), str(tmp_path / "nope")]})
    with outer(a, dd) as c:
        assert c.get("/api/roots").json()["recent"] == [canon(a), canon(b)]
        b.rename(tmp_path / "beta2")
        assert c.get("/api/roots").json()["recent"] == [canon(a)]
        assert post(c, "/api/roots/switch", {"path": canon(b)}).status_code == 403
    assert load_state(str(dd))["recent"] == [canon(a)]


def test_picked_folder_that_vanished(tmp_path):
    with outer(None, tmp_path / "data", picker=FakePicker(str(tmp_path / "missing"))) as c:
        r = post(c, "/api/roots/pick")
        assert r.status_code == 400 and "not found" in r.json()["detail"]
        assert c.get("/api/roots").json()["current"] is None


def test_only_one_dialog_at_a_time(tmp_path, two):
    _, b = two
    pk = FakePicker(str(b))
    with outer(None, tmp_path / "data", picker=pk) as c:
        pk.gate = asyncio.Event()
        out = {}
        t = threading.Thread(target=lambda: out.setdefault("r", post(c, "/api/roots/pick")))
        t.start()
        wait_until(lambda: pk.calls == 1)
        r = post(c, "/api/roots/pick")
        assert r.status_code == 409 and "already open" in r.json()["detail"]
        pk.gate.set()
        t.join(10)
        assert out["r"].json() == {"cancelled": False, "current": canon(b)}


def test_dialog_runner_parsing():
    from deltadeck.roots.picker import PickerError, _run_dialog

    never = lambda rc, msg: False
    assert asyncio.run(_run_dialog(["sh", "-c", "printf '/a b /\\n'"], never)) == "/a b /"
    assert asyncio.run(_run_dialog(["sh", "-c", "echo 'User canceled. (-128)' >&2; exit 1"],
                                   lambda rc, msg: "-128" in msg)) is None
    with pytest.raises(PickerError, match="boom"):
        asyncio.run(_run_dialog(["sh", "-c", "echo boom >&2; exit 2"], never))
    with pytest.raises(PickerError):
        asyncio.run(_run_dialog(["/nonexistent-picker-binary"], never))
