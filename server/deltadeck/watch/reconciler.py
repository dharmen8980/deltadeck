"""The Reconciler: decides when a backstop pass runs and runs it on a low-priority thread
(deltadeck.tree's TreeBackstop does the walking).

The tree is scanned in full on startup; after that backstop passes run only when needed: after the
watcher (re)starts or fails, after a large burst or an ambiguous event, after the machine wakes (or
the clock jumps), and on slow timers.
"""

from __future__ import annotations

import asyncio
import collections
import concurrent.futures
import logging
import os
import sys
import threading
import time

from ..tree import Change, Store, pacer

LOG_NAME = "deltadeck.store"  # the watcher (watcher.py) logs under the same name
log = logging.getLogger(LOG_NAME)

DEGRADED_RESCAN_S = 30.0  # directory pass while the watcher is down (it restarts with a backoff)
DEGRADED_FULL_RESCAN_S = 300.0  # full pass while the watcher is down: in-place edits too
WAKE_CHECK_S = 60.0  # how often the reconciler compares the wall clock with the monotonic clock
WAKE_JUMP_S = 30.0  # they drifted apart by more than this: the machine slept or the clock was set
ACTIVE_WINDOW_S = 600.0  # an HTTP request this recent counts as someone using the viewer
# After a large watcher batch (watcher.py BIG_BATCH), a full pass a little later too: the watcher may
# have dropped events (watchfiles does not pass on the backend's overflow / rescan signal), and only a
# full pass sees in-place edits. At most one per BIG_BATCH_FULL_GAP_S, so a long build does not cause
# back-to-back full passes.
BIG_BATCH_FULL_DELAY_S = 10.0
BIG_BATCH_FULL_GAP_S = 60.0


def _lower_priority() -> None:
    """Backstop worker thread: utility QoS on macOS (efficiency cores), nice 10 on Linux."""
    try:
        if sys.platform == "darwin":
            import ctypes

            ctypes.CDLL(None).pthread_set_qos_class_self_np(0x11, 0)  # QOS_CLASS_UTILITY
        elif sys.platform.startswith("linux"):
            os.setpriority(os.PRIO_PROCESS, threading.get_native_id(), 10)  # per thread on Linux
    except (OSError, AttributeError, ValueError):
        pass


async def _wait_any(events, timeout: float) -> None:
    waits = [asyncio.ensure_future(e.wait()) for e in events]
    try:
        await asyncio.wait(waits, timeout=timeout, return_when=asyncio.FIRST_COMPLETED)
    finally:
        for w in waits:
            w.cancel()


class Reconciler:
    """Decides when a backstop pass runs (see the module docstring) and runs it on a low-priority
    thread. Requests (watcher restart or failure, a large or ambiguous batch, a wake) run as soon as
    they are due; the timers only while someone uses the viewer (a live-update stream is open, or an
    HTTP request came in during ACTIVE_WINDOW_S): with nobody looking they pause, and the pass that
    fell due runs as soon as a client is back. A full pass also counts as a directory pass.

    The clocks are injectable (tests); run_once() is one decision plus at most one pass."""

    def __init__(self, store: Store, on_change, *, quick_interval: float, full_interval: float,
                 watching: bool = False, pause_idle: bool = True, pace: bool = True, remote: bool = False,
                 monotonic=time.monotonic, wall=time.time):
        self.store = store
        self.on_change = on_change
        self.quick_interval = quick_interval
        self.full_interval = full_interval
        self.watching = watching  # a watcher is meant to run (its being down shortens the timer)
        self.watcher_up = False
        self.pause_idle = pause_idle
        self.pace = pace
        self.remote = remote  # a network volume: changes can happen while this machine sleeps
        self._mono = monotonic
        self._wall = wall
        now = monotonic()
        self.last_quick = self.last_full = now
        self.last_activity = now
        self._clock = (now, wall())
        self._root_id = self._stat_root()
        self._cancel = threading.Event()  # set when run() ends: a pass in the worker thread stops
        self._requests: dict[str, tuple[float, str]] = {}  # kind -> (due at, reason)
        self._kick = asyncio.Event()
        self._executor: concurrent.futures.ThreadPoolExecutor | None = None
        self.passes: collections.Counter = collections.Counter()  # "quick" / "full" passes run
        self.history: collections.deque = collections.deque(maxlen=50)  # (kind, reason, seconds, changed)

    # --- inputs -------------------------------------------------------------
    def reset(self) -> None:
        """The tree was just scanned in full (startup)."""
        self.last_quick = self.last_full = self._mono()

    def request(self, kind: str, reason: str, delay: float = 0.0) -> None:
        """Ask for a 'quick' (directory) or 'full' pass within delay seconds; event loop thread."""
        at = self._mono() + delay
        cur = self._requests.get(kind)
        if cur is None or at < cur[0]:
            self._requests[kind] = (at, reason)
        self._kick.set()

    def cancel(self, kind: str, reason: str) -> None:
        """Drop a pending request, if it is still the one made for this reason."""
        cur = self._requests.get(kind)
        if cur is not None and cur[1] == reason:
            del self._requests[kind]

    def touch(self) -> None:
        """An HTTP request: someone is using the viewer."""
        now = self._mono()
        idle = not self.active(now)
        self.last_activity = now
        if idle:
            self._kick.set()

    def client_connected(self) -> None:
        self._kick.set()

    def active(self, now: float | None = None) -> bool:
        now = self._mono() if now is None else now
        return (not self.pause_idle or self.store.subscriber_count() > 0
                or now - self.last_activity < ACTIVE_WINDOW_S)

    def _stat_root(self) -> tuple[int, int] | None:
        try:
            st = os.stat(self.store.root)
        except OSError:
            return None
        return (st.st_dev, st.st_ino)

    def check_clock(self) -> bool:
        """True if the wall clock moved unlike the monotonic one since the last look (the machine
        slept: macOS's and Linux's monotonic clocks stop during sleep; or the clock was set), or the
        root's volume went away or came back (eject, remount).

        On a local volume nothing changes while the machine sleeps, so a wake gets a directory
        pass; on a network volume (others may have written meanwhile) and after a remount, a full
        pass."""
        m, w = self._mono(), self._wall()
        m0, w0 = self._clock
        self._clock = (m, w)
        rid = self._stat_root()
        kind = reason = None
        if rid != self._root_id:
            kind, reason = ("quick" if rid is None else "full"), "root volume changed"
            self._root_id = rid
        if abs((w - w0) - (m - m0)) > WAKE_JUMP_S and kind != "full":
            kind, reason = ("full" if self.remote else "quick"), "wake or clock change"
        if kind is None:
            return False
        if self.active(m):
            self.request(kind, reason)
        else:  # nobody looking: due as soon as someone is
            self.last_quick = float("-inf")
            if kind == "full":
                self.last_full = float("-inf")
        return True

    # --- decisions ----------------------------------------------------------
    def _degraded(self) -> bool:
        return self.watching and not self.watcher_up

    def _quick_every(self) -> float:
        q = self.quick_interval
        if self._degraded():
            q = min(q, DEGRADED_RESCAN_S) if q > 0 else DEGRADED_RESCAN_S
        return q

    def _full_every(self) -> float:
        f = self.full_interval
        if self._degraded():
            f = min(f, DEGRADED_FULL_RESCAN_S) if f > 0 else DEGRADED_FULL_RESCAN_S
        return f

    def next_action(self) -> tuple[str, str] | None:
        now = self._mono()
        for kind in ("full", "quick"):
            req = self._requests.get(kind)
            if req is not None and req[0] <= now:
                return kind, req[1]
        if not self.active(now):
            return None
        f = self._full_every()
        if f > 0 and now - self.last_full >= f:
            return "full", "timer"
        q = self._quick_every()
        if q > 0 and now - self.last_quick >= q:
            return "quick", "timer"
        return None

    def next_wait(self) -> float:
        now = self._mono()
        waits = [WAKE_CHECK_S] + [at - now for at, _ in self._requests.values()]
        if self.active(now):
            f = self._full_every()
            if f > 0:
                waits.append(self.last_full + f - now)
            q = self._quick_every()
            if q > 0:
                waits.append(self.last_quick + q - now)
        return max(0.0, min(waits))

    # --- running ------------------------------------------------------------
    async def run_once(self) -> Change | None:
        self.check_clock()
        act = self.next_action()
        if act is None:
            return None
        kind, reason = act
        self._requests.pop(kind, None)
        if kind == "full":
            self._requests.pop("quick", None)
        fn = self.store.sweep if kind == "full" else self.store.quick_check
        pace = pacer(cancel=self._cancel) if self.pace else pacer(pause=0, cancel=self._cancel)
        t0 = time.monotonic()
        if getattr(self.store, "ignored", None) is not None:
            # what git ignores, again: a .gitignore above the root, global excludes, git found late
            ich = await self._in_worker(self.store.refresh_ignored)
            if ich is not None:
                await self.on_change(ich)
        ch = await self._in_worker(fn, pace)
        now = self._mono()
        self.last_quick = now
        if kind == "full":
            self.last_full = now
        self.passes[kind] += 1
        self.history.append((kind, reason, round(time.monotonic() - t0, 3), ch is not None))
        if ch is not None:
            log.info("%s pass (%s) found changes the watcher had not reported", kind, reason)
            await self.on_change(ch)
        return ch

    async def _in_worker(self, fn, *args):
        if self._executor is not None:
            return await asyncio.get_running_loop().run_in_executor(self._executor, fn, *args)
        return await asyncio.to_thread(fn, *args)

    def request_full_after_burst(self) -> None:
        """A large watcher batch: a full pass BIG_BATCH_FULL_DELAY_S later (later batches of the
        same burst coalesce into it), but not sooner than BIG_BATCH_FULL_GAP_S after the last one."""
        now = self._mono()
        delay = max(BIG_BATCH_FULL_DELAY_S, self.last_full + BIG_BATCH_FULL_GAP_S - now)
        self.request("full", "large batch", delay=delay)

    async def run(self, stop: asyncio.Event) -> None:
        self._cancel.clear()
        self._executor = concurrent.futures.ThreadPoolExecutor(1, thread_name_prefix="reconcile",
                                                               initializer=_lower_priority)
        try:
            while not stop.is_set():
                self._kick.clear()
                try:
                    await self.run_once()
                except asyncio.CancelledError:
                    raise
                except Exception:  # pragma: no cover
                    log.exception("reconcile failed")
                if self.next_action() is not None:
                    continue
                await _wait_any((stop, self._kick), self.next_wait())
        finally:
            self._cancel.set()  # a pass still walking in the worker thread stops at its next tick
            self._executor.shutdown(wait=False, cancel_futures=True)
            self._executor = None
