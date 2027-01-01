"""The watcher drives updates: restarts after errors or an end, full-pass requests, and which
batches ask for a directory or a full pass."""

import asyncio
import os
import time

from deltadeck.tree import scopes as scopes_mod
from deltadeck.watch import reconciler as reconciler_mod
from deltadeck.watch import watcher as watcher_mod
from deltadeck.watch.watcher import _apply_batch, watch_loop
from helpers.fs import write
from helpers.server import running, wait_until
from helpers.store import make_store
from helpers.watch import Clock, noop, rec_for, step


def test_watcher_updates_without_any_backstop_timer(root):
    write(root / "a.md", "a")
    with running(root, watch=True, reconcile_interval=0, full_reconcile_interval=0) as c:
        rec = c.app.state.reconciler
        time.sleep(0.5)
        write(root / "new.md", "x")
        (root / "sub").mkdir()
        write(root / "sub" / "b.md", "b")
        paths = lambda: {f["path"] for f in c.get("/api/tree").json()["files"]}
        wait_until(lambda: {"new.md", "sub/b.md"} <= paths(), timeout=10)
        (root / "a.md").unlink()
        wait_until(lambda: "a.md" not in paths(), timeout=10)
        assert all(reason != "timer" for _, reason, _, _ in rec.history)


def test_watch_loop_restarts_after_error_and_requests_full_pass(root):
    write(root / "a.md", "a")
    s = make_store(root)
    clock = Clock()
    r, _ = rec_for(clock, store=s, watching=True)
    seen_up = []
    asked = []
    real_request = r.request
    r.request = lambda kind, reason, delay=0.0: (asked.append((kind, reason)), real_request(kind, reason, delay))

    def fake_awatch(*a, stop_event, **kw):
        n = len(seen_up)
        seen_up.append(r.watcher_up)

        async def gen():
            if n == 0:
                raise RuntimeError("watcher overflow")
            write(root / "b.md", "b")
            yield {(1, str(root / "b.md"))}
            stop_event.set()

        return gen()

    async def main():
        stop = asyncio.Event()
        changes = []

        async def on_change(ch):
            changes.append(ch)

        await asyncio.wait_for(watch_loop(s, on_change, stop, r, awatch=fake_awatch, retry_max=0.01), 5)
        return changes

    changes = asyncio.run(main())
    assert seen_up == [True, True]
    assert r.watcher_up is False  # down once the loop ended
    assert asked == [("full", "watcher started"), ("full", "watcher restarted")]
    assert "full" not in r._requests  # both attempts ended at once: the degraded timers cover it
    assert any("b.md" in ch.added for ch in changes)


def test_watcher_that_stays_up_keeps_its_full_pass_request(root, monkeypatch):
    s = make_store(root)
    r, _ = rec_for(Clock(), store=s, watching=True)
    monkeypatch.setattr(watcher_mod, "WATCH_SETTLE_S", 0.05)

    def fake_awatch(*a, stop_event, **kw):
        async def gen():
            await asyncio.sleep(0.1)
            stop_event.set()
            return
            yield

        return gen()

    asyncio.run(asyncio.wait_for(watch_loop(s, noop, asyncio.Event(), r, awatch=fake_awatch, retry_max=0.01), 5))
    assert r._requests["full"][1] == "watcher started"


def test_watcher_that_ends_is_restarted(root):
    s = make_store(root)
    r, _ = rec_for(Clock(), store=s, watching=True)
    starts = []

    def fake_awatch(*a, stop_event, **kw):
        starts.append(1)

        async def gen():
            if len(starts) >= 3:
                stop_event.set()
            return
            yield

        return gen()

    asyncio.run(asyncio.wait_for(watch_loop(s, noop, asyncio.Event(), r, awatch=fake_awatch, retry_max=0.01), 5))
    assert len(starts) == 3


def test_watcher_down_shortens_the_directory_pass():
    clock = Clock()
    r, st = rec_for(clock, watching=True)
    r.watcher_up = False
    r.last_activity = clock.t
    clock.advance(reconciler_mod.DEGRADED_RESCAN_S)
    step(r)
    assert st.calls == ["quick"]
    r.watcher_up = True
    clock.advance(reconciler_mod.DEGRADED_RESCAN_S)
    step(r)
    assert st.calls == ["quick"]  # watcher back: the normal 300 s timer
    r.watcher_up = False
    clock.advance(reconciler_mod.DEGRADED_FULL_RESCAN_S - reconciler_mod.DEGRADED_RESCAN_S)
    step(r)
    assert st.calls == ["quick", "full"]  # in-place edits too, every 5 min while down


def test_large_batch_requests_a_directory_pass_then_a_full_one(root):
    s = make_store(root)
    clock = Clock()
    r, _ = rec_for(clock, store=s)
    batch = {(1, str(root / f"f{i}.md")) for i in range(watcher_mod.BIG_BATCH)}
    asyncio.run(_apply_batch(s, noop, batch, r))
    assert r._requests["quick"] == (clock.t + watcher_mod.BIG_BATCH_DELAY_S, "large batch")
    # the watcher may have dropped events (overflow): in-place edits need a full pass. The startup
    # scan was just now, so it waits out the minimum gap between such passes.
    assert r._requests["full"] == (clock.t + reconciler_mod.BIG_BATCH_FULL_GAP_S, "large batch")
    r._requests.clear()
    clock.advance(1000)
    asyncio.run(_apply_batch(s, noop, batch, r))
    assert r._requests["full"] == (clock.t + reconciler_mod.BIG_BATCH_FULL_DELAY_S, "large batch")
    clock.advance(5)
    asyncio.run(_apply_batch(s, noop, batch, r))  # the same burst: still the first request
    assert r._requests["full"][0] == clock.t - 5 + reconciler_mod.BIG_BATCH_FULL_DELAY_S


def test_small_batch_does_not_resolve_every_path(root, monkeypatch):
    s = make_store(root)
    r, _ = rec_for(Clock(), store=s)
    calls = []
    real = os.path.realpath
    monkeypatch.setattr(scopes_mod.os.path, "realpath", lambda p, **kw: (calls.append(p), real(p, **kw))[1])
    batch = {(1, str(root / f"f{i}.md")) for i in range(50)}
    asyncio.run(_apply_batch(s, noop, batch, r))
    assert not [p for p in calls if p.endswith(".md")]


def test_root_event_requests_a_directory_pass_not_a_full_one(root):
    write(root / "a.md", "a")
    s = make_store(root)
    r, _ = rec_for(Clock(), store=s)
    asyncio.run(_apply_batch(s, noop, {(2, str(root))}, r))
    assert r._requests["quick"][1] == "root changed"
    assert "full" not in r._requests


def test_path_outside_root_requests_full_pass(root, tmp_path):
    s = make_store(root)
    r, _ = rec_for(Clock(), store=s)
    asyncio.run(_apply_batch(s, noop, {(2, str(tmp_path / "elsewhere" / "x"))}, r))
    assert r._requests["full"][1] == "path outside the root"
