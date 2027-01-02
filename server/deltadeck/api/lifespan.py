"""A root's app lifespan: the first scan and the background work on startup, all of it stopped on
shutdown (a folder switch or the server stopping)."""

from __future__ import annotations

import asyncio
import contextlib
import logging

from fastapi import FastAPI

from ..watch import watch_loop
from .services import Services

log = logging.getLogger("deltadeck")


def make_lifespan(svc: Services):
    store, hiding, index, reconciler = svc.store, svc.hiding, svc.index, svc.reconciler
    settings, (quick_s, full_s, remote) = svc.settings, svc.intervals

    @contextlib.asynccontextmanager
    async def lifespan(app: FastAPI):
        # files git tracks in ignore-list folders stay visible (a committed node_modules/patched.js)
        await asyncio.to_thread(hiding.refresh_tracked, True)
        # (also while the folder shows them, the default: the tree dims them)
        await asyncio.to_thread(svc.ignored.refresh)  # failing: shown as before, asked again at the next pass
        await asyncio.to_thread(store.full_scan)
        reconciler.reset()
        index.start_background_build()
        stop = asyncio.Event()
        tasks = [asyncio.create_task(reconciler.run(stop))]
        if settings.watch:
            tasks.append(asyncio.create_task(watch_loop(store, svc.feed.on_change, stop, reconciler)))
        log.info("change detection: %s; directory pass %s, full pass %s%s",
                 "file watcher" if settings.watch else "no file watcher",
                 f"every {quick_s:g} s" if quick_s else "off", f"every {full_s:g} s" if full_s else "off",
                 " (network volume)" if remote else "")
        try:
            yield
        finally:
            svc.closing.set()
            store.close_streams()
            stop.set()
            hiding.close()
            index.stop()
            svc.feed.pool.shutdown(wait=False, cancel_futures=True)
            for t in tasks:
                t.cancel()
            await asyncio.gather(*tasks, return_exceptions=True)
            await svc.pdf.close()

    return lifespan
