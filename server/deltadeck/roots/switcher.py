"""RootSwitcher: the outer ASGI app that owns the per-root inner app (create_app) and the
remembered folders; its own routes are in control_routes."""

from __future__ import annotations

import asyncio
import dataclasses
import logging
import os
import secrets
from collections.abc import Callable

from fastapi import FastAPI, Request
from starlette.middleware.trustedhost import TrustedHostMiddleware

from ..api.app import create_app
from ..api.constants import ALLOWED_HOSTS
from ..api.gates import RootGate
from ..api.paths import is_gated_path
from ..api.security import SecurityMiddleware, loopback_origins, same_site_request
from ..config.defaults import RECENT_MAX
from ..config.settings import ConfigError, Settings
from ..config.state import load_state, save_state
from ..core.layout import SEARCH_DIR
from ..fs.pathnames import canonical_path, path_within
from ..search import prune_indexes
from ..seen import SEEN_JSON_MAX, SeenDB, seen_disabled_reason
from .constants import ROOTS_JSON_MAX
from .control_routes import build_control
from .inner import Inner
from .picker import Picker, default_picker

log = logging.getLogger("deltadeck")


class RootSwitcher:
    """Outer ASGI app: security stack -> RootGate -> /api/roots, /api/seen, /api/hiding + no-folder mode, or
    the current inner app. Switch = build + validate, start the new lifespan, swap under a lock, stop the old
    one (its SSE streams end; clients reconnect / reload)."""

    _DEFAULT = object()

    def __init__(self, settings: Settings, *, picker: Picker | None | object = _DEFAULT):
        self.base = settings
        self.picker: Picker | None = default_picker() if picker is RootSwitcher._DEFAULT else picker  # type: ignore[assignment]
        self.token = secrets.token_urlsafe(32)  # per launch; survives root switches
        self.locked = settings.lock_root
        self.inner: Inner | None = None
        self.on_retire: Callable[[Inner], None] | None = None  # tests: observe stopped apps (none kept)
        self._lock = asyncio.Lock()
        self.picking = False  # a native folder dialog is open
        self.state = load_state(settings.data_dir)
        self.seen = SeenDB(settings.data_dir)  # changes history, shared by every root (namespaced)
        self.control = build_control(self)
        gate = RootGate(self._dispatch, token=self.token, origins=loopback_origins(settings.port), locked=self.locked,
                        json_max=ROOTS_JSON_MAX, seen_max=SEEN_JSON_MAX)
        self._stack = SecurityMiddleware(TrustedHostMiddleware(gate, allowed_hosts=ALLOWED_HOSTS), roots=True)

    # -- state ---------------------------------------------------------------------------------

    @property
    def app(self) -> FastAPI | None:
        return self.inner.app if self.inner else None

    @property
    def current(self) -> str | None:
        return self.inner.settings.root if self.inner else None

    def recent(self) -> list[str]:
        live = [p for p in self.state["recent"] if os.path.isdir(p)]
        if live != self.state["recent"]:
            self.state["recent"] = live
            self.save()
        return list(live)

    def _remember(self, root: str) -> None:
        self.state["last_root"] = root
        self.state["recent"] = ([root] + [p for p in self.state["recent"] if p != root])[:RECENT_MAX]
        self.save()
        self.prune_search()

    def prune_search(self) -> None:
        """Search indexes are kept for the current and the recent folders only (others are
        deleted unless another viewer is using them)."""
        s = self.base
        if self.current is not None and path_within(s.data_dir, self.current):
            return
        keep = [self.current, *self.state["recent"]]
        try:
            removed = prune_indexes(os.path.join(s.data_dir, SEARCH_DIR), keep)
        except OSError as e:
            log.warning("could not prune search indexes: %s", e)
            return
        if removed:
            log.info("removed %d search index(es) of folders no longer recent", len(removed))

    def save(self) -> None:
        s = self.base
        # read-only mode never writes inside the browsed folder: skip persisting if the data dir is in it
        if self.current is not None and path_within(s.data_dir, self.current):
            return
        try:
            save_state(s.data_dir, self.state)
        except OSError as e:
            log.warning("could not write %s/state.json: %s", s.data_dir, e)

    def roots_info(self) -> dict:
        return {"current": self.current, "recent": self.recent(),
                "picker_available": self.picker is not None, "switch_enabled": not self.locked}

    def _seen_enabled(self, settings: Settings | None) -> bool:
        return settings is not None and seen_disabled_reason(settings) is None and self.seen.available()

    def config_extra(self, request: Request, settings: Settings | None = None) -> dict:
        out: dict = {"root_switch_enabled": not self.locked, "seen_enabled": self._seen_enabled(settings)}
        if same_site_request(request):
            out["root_token"] = self.token
        return out

    # -- lifecycle -----------------------------------------------------------------------------

    async def _start(self, settings: Settings) -> Inner:
        settings = settings.editable()  # a folder holding the data dir opens read-only
        app = create_app(settings)
        app.state.config_extra = lambda request: self.config_extra(request, settings)
        inner = Inner(app)
        await inner.start()
        return inner

    async def startup(self) -> None:
        if self.base.root is not None:
            async with self._lock:
                self.inner = await self._start(self.base)
                self._remember(self.base.root)

    async def shutdown(self) -> None:
        async with self._lock:
            inner, self.inner = self.inner, None
            if inner is not None:
                await inner.stop()
            self.seen.close()

    async def switch_to(self, path: str) -> str:
        """Serve `path` (already vetted: from the dialog, the CLI or the recent list)."""
        async with self._lock:
            root = canonical_path(path)
            if not os.path.isdir(root):
                raise ConfigError(f"folder not found: {root}")
            old = self.inner
            if old is not None and old.settings.root == root:
                self._remember(root)
                return root
            new = await self._start(dataclasses.replace(self.base, root=root, root_source="browser"))
            self.inner = new
            self._remember(root)
            if old is not None:
                await old.stop()
                if self.on_retire is not None:
                    self.on_retire(old)
            log.info("now serving %s", root)
            return root

    # -- ASGI ----------------------------------------------------------------------------------

    async def __call__(self, scope, receive, send):
        if scope["type"] == "lifespan":
            return await self._lifespan(receive, send)
        await self._stack(scope, receive, send)

    async def _lifespan(self, receive, send) -> None:
        while True:
            msg = await receive()
            if msg["type"] == "lifespan.startup":
                try:
                    await self.startup()
                except BaseException as e:
                    log.exception("startup failed")
                    await send({"type": "lifespan.startup.failed", "message": str(e)})
                    return
                await send({"type": "lifespan.startup.complete"})
            elif msg["type"] == "lifespan.shutdown":
                await self.shutdown()
                await send({"type": "lifespan.shutdown.complete"})
                return

    async def _dispatch(self, scope, receive, send):
        inner = self.inner  # captured once: an in-flight request finishes on the app it started on
        if inner is not None and not is_gated_path(scope.get("path", "")):
            return await inner.app(scope, receive, send)
        await self.control(scope, receive, send)
