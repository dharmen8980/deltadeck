"""The file watcher (watchfiles: FSEvents on macOS, inotify on Linux): reports changes as they
happen, applies each batch to the Store and asks the Reconciler for passes where events may have
been missed."""

from __future__ import annotations

import asyncio
import functools
import logging
import os
import time

from ..tree import Store
from .reconciler import LOG_NAME, Reconciler

log = logging.getLogger(LOG_NAME)

WATCH_SETTLE_S = 3.0  # after the watcher (re)starts: one full pass for what changed before it listened
WATCH_RETRY_MAX_S = 600.0  # the watcher's restart backoff (1, 2, 4 ... s) stops growing here
WATCH_STEP_MS = 100  # how often watchfiles' Rust side wakes to check for events and the stop flag
BIG_BATCH = 2000  # a watcher batch this large (checkout, unpacking): a directory pass shortly after
BIG_BATCH_DELAY_S = 2.0
INDEX_SETTLE_S = 1.0  # after a .git/index write, before asking git which files it tracks


def _index_changed(store: Store, on_change, reconciler: Reconciler | None) -> None:
    """git's index changed (a commit, git add -f, git rm --cached, a checkout): ask git again what
    it ignores (a newly tracked file is no longer ignored, an untracked one may be) and which files
    it tracks in ignore-list folders (forced past its throttle), once, shortly after (a burst of
    writes is one query). git runs before the scan lock is taken."""
    if getattr(store, "_index_task", None) is not None:
        return

    async def run() -> None:
        try:
            await asyncio.sleep(INDEX_SETTLE_S)
            fn = functools.partial(store.refresh_ignored, force_tracked=True, git=True)
            ch = await (reconciler._in_worker(fn) if reconciler is not None else asyncio.to_thread(fn))
            if ch is not None:
                await on_change(ch)
        except asyncio.CancelledError:
            raise
        except Exception as e:  # noqa: BLE001 - never break the watcher
            log.warning("could not refresh git's ignored and tracked files after an index change: %s", e)
        finally:
            store._index_task = None

    store._index_task = asyncio.get_running_loop().create_task(run())


async def _apply_batch(store: Store, on_change, batch, reconciler: Reconciler | None) -> None:
    paths = [os.path.normpath(p) for _, p in batch]
    ignored = getattr(store, "ignored", None)
    if hasattr(store, "scope_of"):
        # events inside hidden folders (node_modules, a build's output, .git): not processed, and
        # a big build there does not count as a large batch; a .gitignore change asks git again
        rels = [store.scope_of(p) for p in paths]
        # (git never reads a .gitignore inside an ignored folder, so those are skipped)
        if ignored is not None and any(r and ignored.is_rule_path(r)
                                       and (r == ".git/info/exclude" or not store.in_hidden_dir(r)) for r in rels):
            ch0 = await (reconciler._in_worker(store.refresh_ignored) if reconciler is not None
                         else asyncio.to_thread(store.refresh_ignored))
            if ch0 is not None:
                await on_change(ch0)
        if getattr(store, "hiding", None) is not None and ".git/index" in rels:
            _index_changed(store, on_change, reconciler)  # a commit or git add: tracked keep
        paths = [p for p, r in zip(paths, rels) if not (r and store.in_hidden_dir(r))]
    if reconciler is not None:
        if len(paths) >= BIG_BATCH:  # where a busy watcher drops or coalesces events
            reconciler.request("quick", "large batch", delay=BIG_BATCH_DELAY_S)
            reconciler.request_full_after_burst()
        base = os.path.basename(store.root)
        root_hit = [p for p in paths if p == store.root
                    or (os.path.basename(p) == base and os.path.realpath(p) == store.root)]
        if root_hit:  # the root's own metadata: re-list what changed, not a full rescan
            reconciler.request("quick", "root changed")
            paths = [p for p in paths if p not in root_hit]
    scopes = store.scopes_for_paths(paths)
    if reconciler is not None and "" in scopes:
        reconciler.request("full", "path outside the root")  # differently spelled, unknown: check all
        scopes = [s for s in scopes if s]
    if not scopes:
        return
    ch = await asyncio.to_thread(store.apply_scopes, scopes)
    if ch is not None:
        await on_change(ch)


async def watch_loop(store: Store, on_change, stop: asyncio.Event, reconciler: Reconciler | None = None, *,
                     awatch=None, retry_max: float = WATCH_RETRY_MAX_S) -> None:
    """watchfiles-based watcher; on_change(Change) is awaited for each non-empty diff.

    If the watcher fails or ends it is restarted (backoff 1, 2, 4 ... s up to retry_max); each start
    asks the reconciler for a full pass WATCH_SETTLE_S later, for what changed while nothing was
    listening (also the gap between the startup scan and the first start). A start that fails
    before then withdraws its request: while the watcher is down the degraded timers cover it,
    and a watcher failing on every start does not cause a full pass per attempt."""
    if awatch is None:
        from watchfiles import awatch
    failures = 0
    started = False
    while not stop.is_set():
        reason = "watcher restarted" if started else "watcher started"
        if reconciler is not None:
            reconciler.request("full", reason, delay=WATCH_SETTLE_S)
            reconciler.watcher_up = True
        started = True
        t_start = time.monotonic()
        try:
            async for batch in awatch(store.root, recursive=True, watch_filter=None,
                                      stop_event=stop, debounce=400, step=WATCH_STEP_MS):
                failures = 0
                await _apply_batch(store, on_change, batch, reconciler)
            if stop.is_set():
                return
            failures += 1
            log.warning("file watcher ended; restarting it")
        except asyncio.CancelledError:
            raise
        except Exception as e:
            failures += 1
            if failures == 1:
                log.warning("file watcher failed (%s); restarting it, backstop passes meanwhile", e, exc_info=True)
            else:
                log.warning("file watcher failed again (%s)", e)
        finally:
            if reconciler is not None:
                reconciler.watcher_up = False
                if time.monotonic() - t_start < WATCH_SETTLE_S:
                    reconciler.cancel("full", reason)
        try:
            await asyncio.wait_for(stop.wait(), timeout=min(retry_max, 2.0 ** (failures - 1)))
            return
        except TimeoutError:
            pass

