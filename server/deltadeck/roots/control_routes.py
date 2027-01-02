"""The RootSwitcher's own app: /api/roots (list, pick, switch, forget), /api/seen, /api/hiding and
the no-folder mode (/api/config, a 409 for the rest of /api, the UI)."""

from __future__ import annotations

from typing import TYPE_CHECKING

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

from ..api.config_payload import config_payload
from ..api.constants import EDIT_METHODS, ROOT_GATE_METHODS
from ..api.messages import NO_FOLDER_SELECTED, NOT_FOUND
from ..api.paths import API_CONFIG, API_REST, REST, ROOTS_PREFIX
from ..api.responses import no_store_json as j
from ..api.routing import new_app, read_route
from ..api.ui import mount_ui
from ..config.settings import ConfigError
from ..fs.pathnames import canonical_path
from ..hiding.routes import register_hiding_routes
from ..seen import register_seen_routes
from .models import PathBody
from .picker import PickerError

if TYPE_CHECKING:
    from .switcher import RootSwitcher


def build_control(sw: RootSwitcher) -> FastAPI:
    """Every handler is async: sw.state is only touched on the event-loop thread (no worker-thread races)."""
    app = new_app()
    register_roots_routes(app, sw)
    register_seen_routes(app, sw.seen, lambda: sw.inner)
    register_hiding_routes(app, lambda: sw.inner)

    @app.api_route(ROOTS_PREFIX + REST, methods=list(ROOT_GATE_METHODS))
    async def roots_not_found(rest: str):
        return j({"detail": NOT_FOUND}, 404)

    register_no_root_routes(app, sw)
    return app


async def _switch(sw: RootSwitcher, path: str) -> JSONResponse | str:
    try:
        return await sw.switch_to(path)
    except ConfigError as e:
        return j({"detail": str(e)}, 400)


def register_roots_routes(app: FastAPI, sw: RootSwitcher) -> None:
    @read_route(app, ROOTS_PREFIX)
    async def roots_get():
        return j(sw.roots_info())

    @app.post(ROOTS_PREFIX + "/pick")
    async def roots_pick():
        if sw.picker is None:
            return j({"detail": "no native folder dialog is available on this machine"}, 501)
        if sw.picking:
            return j({"detail": "a folder dialog is already open"}, 409)
        sw.picking = True
        try:
            chosen = await sw.picker()
        except PickerError as e:
            return j({"detail": str(e)}, e.status)
        finally:
            sw.picking = False
        if not chosen:
            return j({"cancelled": True})
        res = await _switch(sw, chosen)  # a human chose it in the native dialog
        return res if isinstance(res, JSONResponse) else j({"cancelled": False, "current": res})

    @app.post(ROOTS_PREFIX + "/switch")
    async def roots_switch(b: PathBody):
        if b.path not in sw.recent():  # exact match: the browser can only pick from the list
            return j({"detail": "folder is not in the recent list; choose it with the folder dialog"}, 403)
        if canonical_path(b.path) != b.path:  # replaced by a symlink etc. since it was chosen
            sw.state["recent"] = [p for p in sw.state["recent"] if p != b.path]
            sw.save()
            return j({"detail": "folder has moved; choose it again with the folder dialog"}, 400)
        res = await _switch(sw, b.path)
        return res if isinstance(res, JSONResponse) else j({"current": res})

    @app.post(ROOTS_PREFIX + "/forget")
    async def roots_forget(b: PathBody):
        if b.path == sw.current:
            return j({"detail": "cannot forget the folder currently shown"}, 400)
        sw.state["recent"] = [p for p in sw.state["recent"] if p != b.path]
        if sw.state["last_root"] == b.path:
            sw.state["last_root"] = sw.current
        sw.save()
        sw.prune_search()
        return j(sw.roots_info())


def register_no_root_routes(app: FastAPI, sw: RootSwitcher) -> None:
    """No folder selected (only reached when there is no inner app)."""
    s = sw.base

    @read_route(app, API_CONFIG)
    async def config_no_root(request: Request):
        return j({**config_payload(s, root_present=False, editor=None, git_enabled=False),
                  **sw.config_extra(request)})

    @app.api_route(API_REST, methods=list(EDIT_METHODS))  # the same five methods
    async def no_root(rest: str):
        return j({"detail": NO_FOLDER_SELECTED}, 409)

    mount_ui(app, s.ui_dir)
