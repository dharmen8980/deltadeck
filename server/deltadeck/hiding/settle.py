"""Settling hiding updates into the tree (HidingSettler): Store.settle_hiding in a worker thread, one
at a time, and the "applied" part of an update's answer (applied_of)."""

from __future__ import annotations

import asyncio
import logging
from typing import TYPE_CHECKING

from . import limits
from .limits import APPLIED_MAX, SETTLE_WAIT_ITEMS

if TYPE_CHECKING:
    from ..store import Change

log = logging.getLogger("deltadeck")


def _capped(paths) -> tuple[list[str], bool]:
    out = sorted(set(paths))
    return out[:APPLIED_MAX], len(out) > APPLIED_MAX


def applied_of(changes) -> dict:
    """An update's "applied": the files its changes hid and showed (at most APPLIED_MAX each)."""
    hidden, shown = [], []
    for c in changes:
        hidden += [*c.deleted, *(r["from"] for r in c.renames)]
        shown += [*c.added, *(r["to"] for r in c.renames)]
    h, ht = _capped(hidden)
    s, st = _capped(shown)
    applied = {"hidden": h, "shown": s}
    if ht or st:
        applied["truncated"] = True
    return applied


class HidingSettler:
    """Hiding's settles (store, publish, _settle_lock and _tasks: Hiding). SETTLE_WAIT_S is read as
    limits.SETTLE_WAIT_S at call time, so tests can patch it in one place."""

    def _settle_sync(self) -> Change | None:
        return self.store.settle_hiding()

    async def settle(self) -> list:
        """Bring the tree in line with the installed settings (Store.settle_hiding, in a worker
        thread) and publish the change. One at a time: updates made meanwhile are settled by the
        next one together, later ones find nothing to do. Returns the changes."""
        async with self._settle_lock:
            if not self.store.hiding_pending():
                return []
            ch = await asyncio.to_thread(self._settle_sync)
            changes = [ch] if ch is not None else []
            await self.publish(changes, state=False)  # in order: before the next settle's
        return changes

    async def settle_after_update(self, wait: float | None = None) -> dict:
        """The "applied" of an update's answer: settle, waiting at most `wait` s (SETTLE_WAIT_S;
        not at all in a tree of more than SETTLE_WAIT_ITEMS items, where settling takes longer and
        would hold up the event loop thread). A bigger change (a large folder to walk) goes on in
        the background: "pending", and its "change" events follow. Then git is asked again
        (throttled) what it tracks in ignore-list folders (a commit since the last pass), also in
        the background."""
        if wait is None:
            wait = limits.SETTLE_WAIT_S if self.store.known_count() <= SETTLE_WAIT_ITEMS else 0.0
        task = asyncio.create_task(self.settle())
        self._keep(task)
        follow = asyncio.create_task(self._after(task))
        self._keep(follow)
        done, _ = await asyncio.wait({task}, timeout=wait) if wait > 0 else (set(), None)
        if not done or task.cancelled() or task.exception() is not None:
            return {"hidden": [], "shown": [], "pending": True}
        return applied_of(task.result())

    async def _after(self, task: asyncio.Task) -> None:
        await asyncio.wait({task})
        ch = await asyncio.to_thread(lambda: self.store.refresh_ignored(force_tracked=False, git=False))
        if ch is not None:
            await self.publish(ch, state=False)

    def _keep(self, task: asyncio.Task) -> None:
        self._tasks.add(task)
        task.add_done_callback(self._done)

    def _done(self, task: asyncio.Task) -> None:
        self._tasks.discard(task)
        if not task.cancelled() and task.exception() is not None:
            log.error("hidden files: applying the settings failed", exc_info=task.exception())

    def close(self) -> None:
        """The app is shutting down: stop waiting for settles (a worker thread finishes its scan)."""
        for t in list(self._tasks):
            t.cancel()
