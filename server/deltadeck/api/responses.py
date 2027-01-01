"""JSON replies: raw ASGI ones for the middleware and gates, FastAPI ones for the routes, and the
app's HttpError handler. No helper adds a header the caller did not ask for (Cache-Control differs
per route)."""

from __future__ import annotations

import json

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

from ..core.errors import HttpError
from .headers import CONTENT_LENGTH, CONTENT_TYPE, JSON_TYPE, NO_STORE, NO_STORE_HEADER


async def send_body(send, status: int, body: bytes, headers=()) -> None:
    """A complete JSON response (body already encoded) from pure ASGI code."""
    await send({"type": "http.response.start", "status": status, "headers": [
        (CONTENT_TYPE, JSON_TYPE), (CONTENT_LENGTH, str(len(body)).encode()), *headers]})
    await send({"type": "http.response.body", "body": body})


async def send_json(send, status: int, data: dict, extra_headers=()) -> None:
    """A complete no-store JSON response from pure ASGI code (the gates)."""
    await send_body(send, status, json.dumps(data).encode(), (NO_STORE_HEADER, *extra_headers))


def detail(status: int, msg: str, *, headers: dict | None = None, **fields) -> JSONResponse:
    """{"detail": msg, **fields} with `status`; only the headers given."""
    return JSONResponse({"detail": msg, **fields}, status_code=status, headers=headers)


def error_response(e: HttpError, headers: dict | None = None) -> JSONResponse:
    return detail(e.status, e.detail, headers=headers)


def register_error_handler(app: FastAPI) -> None:
    """An uncaught HttpError answers {"detail": e.detail} with e.status (instead of a 500)."""

    @app.exception_handler(HttpError)
    async def _http_error(request: Request, e: HttpError):
        return error_response(e)


def no_store_json(data: dict, status: int = 200) -> JSONResponse:
    return JSONResponse(data, status_code=status, headers=NO_STORE)
