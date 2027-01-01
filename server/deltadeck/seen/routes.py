"""/api/seen* on the RootSwitcher's control app. Every request names the root it was made for; a
mismatch (the folder was switched since) is a 409, so a stale tab never writes into another root's
history. Writes are guarded by RootGate (token, Origin, Sec-Fetch-Site, JSON).

The handlers are module-level: register_seen_routes keeps the database and the current inner app in
`app.state.seen`, and ctx() checks a request against them."""

from __future__ import annotations

import asyncio
import logging
import sqlite3
from collections.abc import Callable
from dataclasses import dataclass
from typing import Any

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from ..api.constants import ROOT_GATE_METHODS
from ..api.messages import NO_FOLDER_SELECTED, NOT_FOUND
from ..api.models import ClientBody
from ..api.paths import REST, SEEN_PREFIX
from ..api.responses import no_store_json as j
from ..api.routing import read_route
from ..fs.filetypes import ext_of
from ..fs.relpath import PathError, check_rel
from ..readers import CONTENT_MAX
from .db import UNSET, SeenDB, seen_disabled_reason
from .digest import docx_text_if_digest, text_if_digest
from .models import CommitBody, ForgetBody, GetBody, MarkBody, RenameBody

log = logging.getLogger("deltadeck")


@dataclass(frozen=True)
class SeenState:
    """app.state.seen: the shared database and `current()` -> the inner app wrapper
    (`.app.state.store`, `.settings`) or None."""
    db: SeenDB
    current: Callable[[], Any]


@dataclass(frozen=True)
class Ctx:
    """A request checked against the current folder: its inner app and the database."""
    inner: Any
    db: SeenDB

    @property
    def root(self) -> str:
        return self.inner.settings.root

    @property
    def store(self):
        return self.inner.app.state.store

    def hidden(self):
        return self.store.rel_hidden  # also what git ignores

    def notify(self, paths: list[str], client: str | None) -> None:
        if paths:
            self.store.publish_event("seen", {"paths": paths, "client": client})


def ctx(request: Request, root: str | None) -> Ctx | JSONResponse:
    state: SeenState = request.app.state.seen
    inner = state.current()
    if inner is None:
        return j({"detail": NO_FOLDER_SELECTED}, 409)
    reason = seen_disabled_reason(inner.settings)
    if reason is not None:
        return j({"detail": reason}, 403)
    if root != inner.settings.root:
        return j({"detail": "the folder was switched; reload"}, 409)
    if not state.db.available():
        return j({"detail": "changes history unavailable"}, 503)
    return Ctx(inner, state.db)


async def run(fn, *a):
    try:
        return await asyncio.to_thread(fn, *a)
    except sqlite3.Error as e:
        log.warning("changes history: %s", e)
        return j({"detail": "changes history error"}, 500)


async def invalid_body(request: Request, exc: RequestValidationError):
    # without the offending input: it may be large, or not JSON-encodable (NaN)
    return j({"detail": [{"loc": list(e.get("loc", ())), "msg": e.get("msg", "")} for e in exc.errors()]}, 422)


async def seen_load(request: Request, root: str | None = None):
    c = ctx(request, root)
    if isinstance(c, JSONResponse):
        return c
    recs = await run(c.db.load, c.root)
    if isinstance(recs, JSONResponse):
        return recs
    since = await run(c.db.since, c.root)
    if isinstance(since, JSONResponse):
        return since
    hidden = c.hidden()  # never hand out records of names denied since
    return j({"records": [r for r in recs if check_rel(r["path"], hidden)], "since": since})


async def seen_snapshot(request: Request, root: str | None = None, path: str | None = None):
    c = ctx(request, root)
    if isinstance(c, JSONResponse):
        return c
    p = check_rel(path, c.hidden())
    if p is None:
        return j({"detail": "path is not allowed"}, 403)
    snap = await run(c.db.snapshot, c.root, p)
    return snap if isinstance(snap, JSONResponse) else j({"snapshot": snap})


async def seen_get(request: Request, b: GetBody):
    c = ctx(request, b.root)
    if isinstance(c, JSONResponse):
        return c
    hidden = c.hidden()
    paths = [p for p in b.paths if check_rel(p, hidden)]
    recs = await run(c.db.get, c.root, paths)
    return recs if isinstance(recs, JSONResponse) else j({"records": recs})


async def _commit_text(b: CommitBody, rel: str, real: str, size: int):
    """What to snapshot: the sent text, the file's text if it hashes to textSha256, or UNSET."""
    if "text" in b.model_fields_set:
        text = b.text
        if isinstance(text, str):
            try:
                text.encode("utf-8")
            except UnicodeEncodeError:
                text = None
        return text
    if b.text_sha256 is None:
        return UNSET
    # never store a text other than the one the user saw: no match drops the stale copy
    if ext_of(rel) == "docx":
        return await asyncio.to_thread(docx_text_if_digest, real, b.text_sha256)
    return None if size > CONTENT_MAX else await asyncio.to_thread(text_if_digest, real, b.text_sha256)


async def seen_commit(request: Request, b: CommitBody):
    c = ctx(request, b.root)
    if isinstance(c, JSONResponse):
        return c
    if check_rel(b.path, c.hidden()) is None:
        return j({"detail": "path is not allowed"}, 403)
    try:
        r, st = await asyncio.to_thread(c.store.guard.resolve_file, b.path)  # a real, visible file
    except PathError as e:
        return j({"detail": e.detail}, e.status)
    text = await _commit_text(b, r.rel, r.real, st.st_size)
    rec = await run(c.db.commit, c.root, r.rel, b.mtime, b.size, text)
    if isinstance(rec, JSONResponse):
        return rec
    c.notify([r.rel], b.client)
    return j({"record": rec})


async def seen_mark(request: Request, b: MarkBody):
    c = ctx(request, b.root)
    if isinstance(c, JSONResponse):
        return c
    store = c.store
    hidden = store.rel_hidden
    # only files the tree shows (the walker applies every path rule)
    entries = list({e.path: (e.path, e.mtime, e.size) for e in b.entries
                    if check_rel(e.path, hidden) and store.get(e.path) is not None}.values())
    recs = await run(c.db.mark, c.root, entries) if entries else []
    if isinstance(recs, JSONResponse):
        return recs
    c.notify([r["path"] for r in recs], b.client)
    return j({"records": recs})


async def seen_forget(request: Request, b: ForgetBody):
    c = ctx(request, b.root)
    if isinstance(c, JSONResponse):
        return c
    hidden = c.hidden()
    paths = [p for p in b.paths if check_rel(p, hidden)]
    done = await run(c.db.forget, c.root, paths) if paths else None
    if isinstance(done, JSONResponse):
        return done
    if paths:  # other tabs drop these records (a `get` would not tell "none" from a failure)
        c.store.publish_event("seen", {"paths": paths, "client": b.client, "forgotten": True})
    return j({"forgotten": len(paths)})


async def seen_rename(request: Request, b: RenameBody):
    c = ctx(request, b.root)
    if isinstance(c, JSONResponse):
        return c
    hidden = c.hidden()
    if check_rel(b.from_, hidden) is None or check_rel(b.to, hidden) is None:
        return j({"detail": "path is not allowed"}, 403)
    moved = await run(c.db.rename, c.root, b.from_, b.to)
    return moved if isinstance(moved, JSONResponse) else j({"moved": moved})


async def seen_clear(request: Request, b: ClientBody):
    c = ctx(request, b.root)
    if isinstance(c, JSONResponse):
        return c
    out = await run(c.db.clear, c.root)
    if isinstance(out, JSONResponse):
        return out
    paths, since = out
    # always announced (another tab may hold records not yet written here); no path list
    c.store.publish_event("seen", {"paths": [], "client": b.client, "cleared": True, "since": since})
    return j({"cleared": len(paths), "since": since})


async def seen_not_found(rest: str):
    return j({"detail": NOT_FOUND}, 404)


def register_seen_routes(app: FastAPI, db: SeenDB, current: Callable[[], Any]) -> None:
    """Adds /api/seen* to the control app (in this order: the catch-all 404 goes last). `current()`
    -> the inner app wrapper or None."""
    app.state.seen = SeenState(db, current)
    app.add_exception_handler(RequestValidationError, invalid_body)
    read_route(app, SEEN_PREFIX)(seen_load)
    read_route(app, SEEN_PREFIX + "/snapshot")(seen_snapshot)
    for op, handler in (("get", seen_get), ("commit", seen_commit), ("mark", seen_mark),
                        ("forget", seen_forget), ("rename", seen_rename), ("clear", seen_clear)):
        app.post(f"{SEEN_PREFIX}/{op}")(handler)
    app.api_route(SEEN_PREFIX + REST, methods=list(ROOT_GATE_METHODS))(seen_not_found)
