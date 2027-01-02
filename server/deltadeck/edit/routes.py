"""HTTP routes for editing (/api/edit/*). The auth gate in front of them is api.gates.EditGate;
uploads go through api.multipart."""

from __future__ import annotations

import asyncio

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse, Response
from starlette.formparsers import MultiPartException

from ..api.constants import MAX_UPLOAD_FIELDS, MAX_UPLOAD_FILES
from ..api.headers import HISTORY_SHA256, HISTORY_SIZE, HISTORY_TRUNCATED, NO_STORE
from ..api.multipart import LimitedMultiPart, UploadTooLarge
from ..api.paths import EDIT_PREFIX, EDIT_UPLOAD
from ..api.routing import read_route
from ..config.env import truthy
from .editor import Editor
from .errors import EditError
from .models import (
    CopyBody,
    HistoryRestoreBody,
    MoveBody,
    PathBody,
    PurgeBody,
    SaveBody,
    TrashRestoreBody,
)
from .recovery.audit import AUDIT_RECENT_DEFAULT


def register_edit_routes(app: FastAPI, editor: Editor, on_change) -> None:
    def err(e: EditError) -> JSONResponse:
        return JSONResponse(e.body(), status_code=e.status, headers=NO_STORE)

    async def run(fn, *args):
        try:
            res, ch = await asyncio.to_thread(fn, *args)
        except EditError as e:
            return err(e)
        if ch is not None:
            await on_change(ch)
        return res

    async def read(fn, *args):
        try:
            return await asyncio.to_thread(fn, *args)
        except EditError as e:
            return err(e)

    def get(path: str):
        return read_route(app, EDIT_PREFIX + path)

    @app.put(EDIT_PREFIX + "/file")
    async def edit_save(b: SaveBody):
        return await run(editor.save, b.path, b.content, b.base_sha256, b.create)

    @app.post(EDIT_PREFIX + "/mkdir")
    async def edit_mkdir(b: PathBody):
        return await run(editor.mkdir, b.path)

    @app.post(EDIT_PREFIX + "/move")
    async def edit_move(b: MoveBody):
        return await run(editor.move, b.src, b.to, b.overwrite, b.create_parents)

    @app.post(EDIT_PREFIX + "/copy")
    async def edit_copy(b: CopyBody):
        return await run(editor.copy, b.src, b.to)

    @app.post(EDIT_PREFIX + "/delete")
    async def edit_delete(b: PathBody):
        return await run(editor.delete, b.path)

    @get("/trash")
    async def edit_trash():
        return await read(editor.trash_list)

    @app.post(EDIT_PREFIX + "/trash/restore")
    async def edit_trash_restore(b: TrashRestoreBody):
        return await run(editor.trash_restore, b.id, b.to)

    @app.post(EDIT_PREFIX + "/trash/purge")
    async def edit_trash_purge(b: PurgeBody):
        return await run(editor.trash_purge, b.id, b.all)

    @get("/history")
    async def edit_history(path: str | None = None):
        return await read(editor.history_list, path)

    @get("/history/content")
    async def edit_history_content(path: str | None = None, id: str | None = None):
        res = await read(editor.history_content, path, id)
        if isinstance(res, Response):
            return res
        man, data, truncated = res
        return Response(data, media_type="text/plain; charset=utf-8", headers={
            **NO_STORE, HISTORY_TRUNCATED: "1" if truncated else "0",
            HISTORY_SHA256: man["sha256"], HISTORY_SIZE: str(man["size"])})

    @app.post(EDIT_PREFIX + "/history/restore")
    async def edit_history_restore(b: HistoryRestoreBody):
        return await run(editor.history_restore, b.path, b.id)

    @get("/audit")
    async def edit_audit(limit: int = AUDIT_RECENT_DEFAULT):
        return await read(editor.audit_recent, limit)

    @app.post(EDIT_UPLOAD)
    async def edit_upload(request: Request):
        parser = LimitedMultiPart(request.headers, request.stream(), max_files=MAX_UPLOAD_FILES,
                                  max_fields=MAX_UPLOAD_FIELDS, file_limit=editor.s.upload_max_bytes)
        try:
            form = await parser.parse()
        except UploadTooLarge:
            return err(EditError(413, f"file larger than {editor.s.upload_max_bytes} bytes"))
        except MultiPartException as e:
            return err(EditError(400, e.message))
        try:
            files = [(f.filename or "", f.file) for k, f in form.multi_items()
                     if k in ("files", "files[]") and not isinstance(f, str)]
            fields = {k: v for k, v in form.multi_items() if isinstance(v, str)}
            return await run(editor.upload, fields.get("dir", ""), files,
                             truthy(fields.get("overwrite")), truthy(fields.get("create_dir")))
        finally:
            await form.close()
