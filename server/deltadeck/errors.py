"""HTTP error responses: an uncaught HttpError (deltadeck.core.errors, re-exported here) answers
{"detail": ...} with its status; no_store_json for uncached JSON replies."""

from __future__ import annotations

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

from .core.errors import HttpError

NO_STORE = {"Cache-Control": "no-store"}


def error_response(e: HttpError, headers: dict | None = None) -> JSONResponse:
    return JSONResponse({"detail": e.detail}, status_code=e.status, headers=headers)


def register_error_handler(app: FastAPI) -> None:
    """An uncaught HttpError answers {"detail": e.detail} with e.status (instead of a 500)."""

    @app.exception_handler(HttpError)
    async def _http_error(request: Request, e: HttpError):
        return error_response(e)


def no_store_json(data: dict, status: int = 200) -> JSONResponse:
    return JSONResponse(data, status_code=status, headers=NO_STORE)
