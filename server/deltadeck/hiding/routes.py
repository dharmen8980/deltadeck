"""/api/hiding*: a folder's hidden-file settings (hiding/service.py), served by the RootSwitcher's control
app behind RootGate (X-Root-Token, same-origin, JSON, ROOTS_JSON_MAX), like /api/seen. Allowed in
--read-only mode and with --lock-root: they only write <data dir>/roots/<key>/hiding.json."""

from __future__ import annotations

import asyncio
from collections.abc import Callable

from fastapi import FastAPI, Query, Request
from fastapi.responses import JSONResponse
from pydantic import ConfigDict, Field, StrictBool

from ..api.constants import ROOT_GATE_METHODS
from ..api.messages import CROSS_SITE_REFUSED, NO_FOLDER_SELECTED, NOT_FOUND
from ..api.models import ClientBody
from ..api.paths import HIDING_PREFIX, REST
from ..api.responses import no_store_json
from ..api.routing import read_route
from ..api.security import same_site_request
from .limits import COUNT_PATHS_MAX, MAX_ADD, MAX_RULES
from .listing import count_files
from .update import HidingError

COUNT_PATHS = Query(default=[])  # the repeated ?path= of /api/hiding/count


class HidingUpdate(ClientBody):
    """`client` is echoed in the "hiding" SSE event."""
    model_config = ConfigDict(extra="forbid")  # an old client's hide_paths or builtin: 422
    hide_git: StrictBool | None = None
    hide_dot: StrictBool | None = None
    add_rules: list[str] | None = Field(None, max_length=MAX_ADD)
    remove_rules: list[str] | None = Field(None, max_length=MAX_RULES)
    # show + hide: at most MAX_PATHS together, checked by Hiding.update (400; the body is <= 64 KB)
    show: list[str] | None = None
    hide: list[str] | None = None


def register_hiding_routes(app: FastAPI, current: Callable[[], object | None]) -> None:
    """`current()` -> the inner app wrapper (`.app.state.hiding`, `.settings`) or None. Every
    request names the root it was made for; a mismatch (the folder was switched since) is a 409.
    The control app's RequestValidationError handler (seen/routes.py) answers bad bodies with 422."""
    j = no_store_json

    def ctx(root: str | None):
        inner = current()
        if inner is None:
            return j({"detail": NO_FOLDER_SELECTED}, 409)
        if root != inner.settings.root:
            return j({"detail": "folder changed"}, 409)
        return inner.app.state.hiding

    def read_ctx(request: Request, root: str | None):
        """ctx() of a GET, which RootGate lets through: refuse cross-site reads first."""
        if not same_site_request(request):
            return j({"detail": CROSS_SITE_REFUSED}, 403)
        return ctx(root)

    @read_route(app, HIDING_PREFIX)
    async def hiding_get(request: Request, root: str | None = None):
        hiding = read_ctx(request, root)
        if isinstance(hiding, JSONResponse):
            return hiding
        return j(await asyncio.to_thread(hiding.state))  # state() may detect git (a subprocess)

    @read_route(app, HIDING_PREFIX + "/items")
    async def hiding_items(request: Request, root: str | None = None):
        """What is hidden in the folder (the Hidden files dialog); asks git first (throttled)."""
        hiding = read_ctx(request, root)
        if isinstance(hiding, JSONResponse):
            return hiding
        reveal = current().settings.allow_reveal
        # a pending update settles first, in order with every other settle (its "change" goes out
        # before a later update's)
        await hiding.settle()
        body, changes = await asyncio.to_thread(hiding.items, reveal=reveal, settle=False)
        if changes:
            await hiding.publish(changes, state=False)
        return j(body)

    @read_route(app, HIDING_PREFIX + "/count")
    async def hiding_count(request: Request, root: str | None = None, path: list[str] = COUNT_PATHS):
        """Bounded file counts below hidden items (listing.count_files)."""
        hiding = read_ctx(request, root)
        if isinstance(hiding, JSONResponse):
            return hiding
        if not 1 <= len(path) <= COUNT_PATHS_MAX:
            return j({"detail": f"give 1 to {COUNT_PATHS_MAX} paths"}, 400)
        reveal = current().settings.allow_reveal
        return j(await asyncio.to_thread(count_files, hiding.guard, path, reveal=reveal))

    @app.post(HIDING_PREFIX + "/update")
    async def hiding_update(b: HidingUpdate):
        hiding = ctx(b.root)
        if isinstance(hiding, JSONResponse):
            return hiding
        before = hiding.version
        try:
            # in a worker thread: it reads and writes hiding.json (no git, no scan)
            state = await asyncio.to_thread(
                hiding.update, hide_git=b.hide_git, hide_dot=b.hide_dot, add_rules=b.add_rules or (),
                remove_rules=b.remove_rules or (), show=b.show or (), hide=b.hide or ())
        except HidingError as e:
            return j(e.to_json(), e.status)
        # the tree follows: "change" (tree; the search index in the background), then "hiding"; a
        # big change answers "pending" and its "change" comes later
        applied = await hiding.settle_after_update()
        await hiding.publish((), b.client, state=hiding.version != before)
        return j({**state, "applied": applied})

    @app.api_route(HIDING_PREFIX + REST, methods=list(ROOT_GATE_METHODS))
    async def hiding_not_found(rest: str):
        return j({"detail": NOT_FOUND}, 404)
