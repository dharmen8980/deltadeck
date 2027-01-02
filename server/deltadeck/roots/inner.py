"""One root's app inside the RootSwitcher, with its lifespan run in a task of its own."""

from __future__ import annotations

import asyncio
import logging

from fastapi import FastAPI

from ..config.settings import Settings

log = logging.getLogger("deltadeck")


class Inner:
    """One per-root app; its lifespan runs in a dedicated task so startup and shutdown happen in
    the same task whichever request triggered the switch."""

    def __init__(self, app: FastAPI):
        self.app = app
        self.settings: Settings = app.state.settings
        self._ready = asyncio.Event()
        self._stop = asyncio.Event()
        self._error: BaseException | None = None
        self._task: asyncio.Task | None = None

    async def _run(self) -> None:
        try:
            async with self.app.router.lifespan_context(self.app):
                self._ready.set()
                await self._stop.wait()
        except BaseException as e:
            if not self._ready.is_set():
                self._error = e
                self._ready.set()
                return
            log.exception("error shutting down the app for %s", self.settings.root)

    async def start(self) -> None:
        self._task = asyncio.create_task(self._run(), name=f"root-lifespan:{self.settings.root_key}")
        await self._ready.wait()
        if self._error is not None:
            raise self._error

    async def stop(self) -> None:
        self._stop.set()
        if self._task is not None:
            await asyncio.shield(self._task)
