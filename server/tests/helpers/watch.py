"""The Reconciler on a fake clock and a fake store, stepped one pass at a time, and a store's paths."""

import asyncio

from deltadeck.reconcile import Reconciler


def store_tree(s):
    """(file paths, dir paths) of a store's snapshot."""
    snap = s.snapshot()
    return {f["path"] for f in snap["files"]}, set(snap["dirs"])


class Clock:
    def __init__(self, t=1000.0):
        self.t = t
        self.w = 1_700_000_000.0

    def mono(self):
        return self.t

    def wall(self):
        return self.w

    def advance(self, s, wall=None):
        self.t += s
        self.w += s if wall is None else wall


class FakeStore:
    def __init__(self):
        self.calls = []
        self.subscribers = 0
        self.root = "/nonexistent"

    def subscriber_count(self):
        return self.subscribers

    def quick_check(self, pace=None):
        self.calls.append("quick")

    def sweep(self, pace=None):
        self.calls.append("full")


async def noop(ch):
    """An on_change that ignores the change."""


def rec_for(clock, quick=300.0, full=1800.0, store=None, **kw):
    st = store or FakeStore()
    r = Reconciler(st, noop, quick_interval=quick, full_interval=full, monotonic=clock.mono,
                   wall=clock.wall, pace=False, **kw)
    r.reset()
    return r, st


def step(r):
    return asyncio.run(r.run_once())
