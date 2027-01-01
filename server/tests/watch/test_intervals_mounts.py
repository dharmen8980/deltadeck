"""Backstop timers: intervals honoured or off, requests when due, wake and clock jumps, the root
volume going away, pausing without clients, activity, defaults for remote mounts and options."""

import os

import pytest
from deltadeck.config import Settings, settings_from_args
from deltadeck.watch import backstop_intervals
from deltadeck.watch import mounts as mounts_mod
from deltadeck.watch import reconciler as reconciler_mod
from helpers.server import running
from helpers.watch import Clock, FakeStore, rec_for, step


def test_backstop_intervals_are_honoured():
    clock = Clock()
    r, st = rec_for(clock, quick=300, full=1800, pause_idle=False)
    clock.advance(299)
    step(r)
    assert st.calls == []
    assert r.next_wait() == pytest.approx(1)
    clock.advance(1)
    step(r)
    assert st.calls == ["quick"]
    clock.advance(1500)  # t=1800 since the startup scan
    step(r)
    assert st.calls == ["quick", "full"]
    clock.advance(299)  # a full pass also counts as a directory pass
    step(r)
    assert st.calls == ["quick", "full"]


def test_zero_intervals_turn_the_timers_off():
    clock = Clock()
    r, st = rec_for(clock, quick=0, full=0, pause_idle=False)
    clock.advance(10 ** 6, wall=10 ** 6)
    step(r)
    assert st.calls == []
    assert r.next_wait() == reconciler_mod.WAKE_CHECK_S  # only the wake check left


def test_requests_run_when_due():
    clock = Clock()
    r, st = rec_for(clock, quick=0, full=0)
    r.request("full", "watcher started", delay=3)
    r.request("quick", "large batch")
    step(r)
    assert st.calls == ["quick"]
    step(r)
    assert st.calls == ["quick"]
    clock.advance(3)
    step(r)
    assert st.calls == ["quick", "full"]


def test_wake_or_clock_jump_triggers_a_pass():
    clock = Clock()
    r, st = rec_for(clock, quick=0, full=0)
    r.last_activity = clock.t
    clock.advance(1, wall=3600)  # the monotonic clock stood still while asleep
    step(r)
    assert st.calls == ["quick"]  # a local volume: nothing changed while asleep but what the watcher saw
    clock.advance(1, wall=1)  # no jump: nothing
    step(r)
    assert st.calls == ["quick"]
    r.remote = True  # a network volume: others may have edited files meanwhile
    clock.advance(1, wall=3600)
    step(r)
    assert st.calls == ["quick", "full"]


def test_wake_while_idle_runs_when_a_client_returns():
    clock = Clock()
    r, st = rec_for(clock, quick=300, full=1800, remote=True)
    clock.advance(reconciler_mod.ACTIVE_WINDOW_S + 1)
    step(r)
    clock.advance(1, wall=7200)
    step(r)
    assert st.calls == []  # nobody looking
    st.subscribers = 1
    step(r)
    assert st.calls == ["full"]


def test_root_volume_gone_and_back_triggers_passes(tmp_path):
    vol = tmp_path / "vol"
    vol.mkdir()
    clock = Clock()
    st = FakeStore()
    st.root = str(vol)
    r, _ = rec_for(clock, quick=0, full=0, store=st)
    r.last_activity = clock.t
    step(r)
    assert st.calls == []
    vol.rmdir()  # ejected
    step(r)
    assert st.calls == ["quick"]  # the directory pass empties the tree
    vol.mkdir()  # mounted again (another inode): files may have been edited elsewhere
    step(r)
    assert st.calls == ["quick", "full"]
    step(r)
    assert st.calls == ["quick", "full"]


def test_timers_pause_without_clients_and_resume():
    clock = Clock()
    r, st = rec_for(clock, quick=300, full=1800)
    clock.advance(reconciler_mod.ACTIVE_WINDOW_S + 400)
    step(r)
    assert st.calls == []  # idle: paused
    assert r.next_wait() == reconciler_mod.WAKE_CHECK_S
    r.touch()  # an HTTP request
    step(r)
    assert st.calls == ["quick"]
    clock.advance(reconciler_mod.ACTIVE_WINDOW_S + 400)
    st.subscribers = 1  # an open live-update stream also counts
    step(r)
    assert st.calls == ["quick", "full"]  # the full timer fell due meanwhile


def test_no_pause_when_configured():
    clock = Clock()
    r, st = rec_for(clock, quick=300, full=0, pause_idle=False)
    clock.advance(reconciler_mod.ACTIVE_WINDOW_S + 400)
    step(r)
    assert st.calls == ["quick"]


def test_http_requests_count_as_activity(root):
    with running(root) as c:
        rec = c.app.state.reconciler
        rec.last_activity = float("-inf")
        assert not rec.active()
        c.get("/api/tree")
        assert rec.active()


# --- configuration ------------------------------------------------------------

def test_backstop_intervals_defaults_and_remote(monkeypatch, root):
    monkeypatch.setattr(mounts_mod, "mount_type", lambda p: "apfs")
    s = Settings.make(str(root))
    assert backstop_intervals(s) == (mounts_mod.DEFAULT_RESCAN_S, mounts_mod.DEFAULT_FULL_RESCAN_S, False)
    monkeypatch.setattr(mounts_mod, "mount_type", lambda p: "smbfs")
    assert backstop_intervals(s) == (mounts_mod.REMOTE_RESCAN_S, mounts_mod.REMOTE_FULL_RESCAN_S, True)
    monkeypatch.setattr(mounts_mod, "mount_type", lambda p: "fuse.mergerfs")  # any Linux FUSE mount
    assert backstop_intervals(s)[2] is True
    monkeypatch.setattr(mounts_mod, "mount_type", lambda p: "fuseblk")  # ntfs-3g: a local disk
    assert backstop_intervals(s)[2] is False
    s = Settings.make(str(root), reconcile_interval=0, full_reconcile_interval=90)
    assert backstop_intervals(s) == (0.0, 90.0, False)


def test_mount_type_of_the_root_filesystem():
    assert mounts_mod.mount_type("/") not in ("", None) or os.name != "posix"


def test_rescan_options_from_cli_and_env(tmp_path):
    base = ["--root", str(tmp_path), "--data-dir", str(tmp_path / "data")]
    s = settings_from_args(base, env={})
    assert (s.reconcile_interval, s.full_reconcile_interval, s.rescan_when_idle) == (None, None, False)
    s = settings_from_args(base + ["--rescan-interval", "20", "--full-rescan-interval", "0", "--rescan-when-idle"],
                           env={})
    assert (s.reconcile_interval, s.full_reconcile_interval, s.rescan_when_idle) == (20.0, 0.0, True)
    env = {"DELTADECK_RESCAN_INTERVAL": "45", "DELTADECK_FULL_RESCAN_INTERVAL": "600",
           "DELTADECK_RESCAN_WHEN_IDLE": "1"}
    s = settings_from_args(base, env=env)
    assert (s.reconcile_interval, s.full_reconcile_interval, s.rescan_when_idle) == (45.0, 600.0, True)
    s = settings_from_args(base + ["--rescan-interval", "5"], env=env)  # flag beats env
    assert s.reconcile_interval == 5.0
    s = settings_from_args(base + ["--rescan-interval", "-3"], env={})
    assert s.reconcile_interval == 0.0
