"""The token gates (pure ASGI) in front of the mutating routes: EditGate (/api/edit/*, a root's app)
and RootGate (/api/roots*, /api/seen*, /api/hiding*, the outer RootSwitcher). Both check a per-launch
token header, Sec-Fetch-Site same-origin (if sent), a loopback viewer/dev Origin (if sent), the body's
content type and its size. Both sit inside TrustedHostMiddleware, so a foreign Host is still a 400."""

from __future__ import annotations

import hmac
from http import HTTPStatus

from . import messages as m
from .constants import EDIT_METHODS, MUTATING_METHODS, READ_METHODS, ROOT_GATE_METHODS
from .headers import (
    CONTENT_LENGTH,
    CONTENT_TYPE,
    EDIT_TOKEN_HEADER,
    JSON_TYPE,
    MULTIPART_TYPE,
    ORIGIN,
    ROOT_TOKEN_HEADER,
    SAME_ORIGIN,
    SEC_FETCH_SITE,
    allow_header,
)
from .paths import EDIT_UPLOAD, is_edit_path, is_gated_path, is_roots_path, is_seen_path
from .responses import send_json

Refusal = tuple[int, str]  # (status, detail)


def collect_headers(scope) -> dict[bytes, list[bytes]]:
    """Every value of each request header, by lower-case name."""
    headers: dict[bytes, list[bytes]] = {}
    for k, v in scope.get("headers", []):
        headers.setdefault(k.lower(), []).append(v)
    return headers


def content_length_refusal(scope, limit: int) -> Refusal | None:
    """A declared Content-Length over `limit` (413) or not a number (400)."""
    for k, v in scope.get("headers", []):
        if k.lower() == CONTENT_LENGTH:
            try:
                if int(v) > limit:
                    return 413, m.BODY_TOO_LARGE
            except ValueError:
                return 400, m.BAD_CONTENT_LENGTH
    return None


def content_type_of(headers: dict[bytes, list[bytes]]) -> bytes:
    return b";".join(headers.get(CONTENT_TYPE, [])).split(b";", 1)[0].strip().lower()


class _BodyTooLarge(Exception):
    pass


class TokenGate:
    """The checks both gates share; subclasses name the header, the messages and the methods."""

    TOKEN_HEADER: bytes
    METHODS: tuple[str, ...]  # the Allow header of a 405
    TOKEN_REFUSED: str
    CROSS_SITE_REFUSED: str
    ORIGIN_REFUSED: str

    def __init__(self, app, *, token: str | None, origins: set[str]):
        self.app = app
        self.token = token.encode() if token else None
        self.origins = origins

    def caller_refusal(self, headers: dict[bytes, list[bytes]]) -> Refusal | None:
        """Exactly one matching token, then same-origin Sec-Fetch-Site and a loopback Origin (if sent)."""
        tok = headers.get(self.TOKEN_HEADER, [])
        if len(tok) != 1 or not hmac.compare_digest(tok[0], self.token):
            return 403, self.TOKEN_REFUSED
        if any(v.strip().lower() != SAME_ORIGIN for v in headers.get(SEC_FETCH_SITE, [])):
            return 403, self.CROSS_SITE_REFUSED
        for o in headers.get(ORIGIN, []):
            if o.decode("latin-1").strip().lower() not in self.origins:
                return 403, self.ORIGIN_REFUSED
        return None

    async def refuse(self, send, refusal: Refusal) -> None:
        status, msg = refusal
        extra = [allow_header(self.METHODS)] if status == HTTPStatus.METHOD_NOT_ALLOWED else []
        await send_json(send, status, {"detail": msg}, extra)


class EditGate(TokenGate):
    """Guards every /api/edit/* request (all methods). Disabled (no token) -> 403 for everything
    below /api/edit. The body limit is enforced while it streams (uploads are parsed as they arrive)."""

    TOKEN_HEADER = EDIT_TOKEN_HEADER
    METHODS = EDIT_METHODS
    TOKEN_REFUSED = m.EDIT_TOKEN_REFUSED
    CROSS_SITE_REFUSED = m.EDIT_CROSS_SITE_REFUSED
    ORIGIN_REFUSED = m.EDIT_ORIGIN_REFUSED

    def __init__(self, app, *, token: str | None, origins: set[str], json_max: int, upload_max: int):
        super().__init__(app, token=token, origins=origins)
        self.json_max = json_max
        self.upload_max = upload_max

    def _refusal(self, scope) -> Refusal | None:
        if self.token is None:
            return 403, m.EDITING_DISABLED
        method = scope["method"]
        if method not in EDIT_METHODS:
            return 405, m.METHOD_NOT_ALLOWED
        headers = collect_headers(scope)
        if (refusal := self.caller_refusal(headers)) is not None:
            return refusal
        if method in MUTATING_METHODS:
            want = MULTIPART_TYPE if scope["path"] == EDIT_UPLOAD else JSON_TYPE
            if content_type_of(headers) != want:
                return 403, m.content_type_must_be(want)
        return None

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http" or not is_edit_path(scope["path"]):
            return await self.app(scope, receive, send)
        limit = self.upload_max if scope["path"] == EDIT_UPLOAD else self.json_max
        refusal = self._refusal(scope) or content_length_refusal(scope, limit)
        if refusal is not None:
            return await self.refuse(send, refusal)
        seen = 0
        started = exceeded = False

        async def limited_receive():
            nonlocal seen, exceeded
            msg = await receive()
            if msg["type"] == "http.request":
                seen += len(msg.get("body", b""))
                if seen > limit:
                    exceeded = True
                    raise _BodyTooLarge()
            return msg

        async def tracking_send(msg):
            nonlocal started
            if exceeded:  # the framework turned our exception into its own error: report a 413
                if msg["type"] == "http.response.start" and not started:
                    started = True
                    await send_json(send, 413, {"detail": m.BODY_TOO_LARGE})
                return
            if msg["type"] == "http.response.start":
                started = True
            await send(msg)

        try:
            await self.app(scope, limited_receive, tracking_send)
        except _BodyTooLarge:
            if not started:
                await send_json(send, 413, {"detail": m.BODY_TOO_LARGE})


class RootGate(TokenGate):
    """Guards mutating /api/roots/*, /api/seen/* and /api/hiding/* requests: POST only, JSON, a
    bounded body (buffered, then replayed). GET/HEAD pass (read-only routes). --lock-root -> 403
    below /api/roots only (the changes history and the hidden-file settings still work)."""

    TOKEN_HEADER = ROOT_TOKEN_HEADER
    METHODS = ROOT_GATE_METHODS
    TOKEN_REFUSED = m.ROOT_TOKEN_REFUSED
    CROSS_SITE_REFUSED = m.CROSS_SITE_REFUSED
    ORIGIN_REFUSED = m.ORIGIN_REFUSED

    def __init__(self, app, *, token: str, origins: set[str], locked: bool, json_max: int, seen_max: int):
        super().__init__(app, token=token, origins=origins)
        self.locked = locked
        self.json_max = json_max  # /api/roots*, /api/hiding*
        self.seen_max = seen_max  # /api/seen* (carries text snapshots)

    def _refusal(self, scope) -> Refusal | None:
        method = scope["method"]
        if method in READ_METHODS:
            return None
        if method != "POST":
            return 405, m.METHOD_NOT_ALLOWED
        if self.locked and is_roots_path(scope["path"]):
            return 403, m.ROOTS_LOCKED
        headers = collect_headers(scope)
        if (refusal := self.caller_refusal(headers)) is not None:
            return refusal
        if content_type_of(headers) != JSON_TYPE:
            return 403, m.content_type_must_be(JSON_TYPE)
        return None

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http" or not is_gated_path(scope["path"]):
            return await self.app(scope, receive, send)
        refusal = self._refusal(scope)
        if refusal is not None:
            return await self.refuse(send, refusal)
        if scope["method"] != "POST":
            return await self.app(scope, receive, send)
        limit = self.seen_max if is_seen_path(scope["path"]) else self.json_max
        if (refusal := content_length_refusal(scope, limit)) is not None:
            return await self.refuse(send, refusal)
        chunks, size, more = [], 0, True  # buffer the body under a hard limit, then replay it
        while more:
            msg = await receive()
            if msg["type"] == "http.disconnect":
                return
            chunk = msg.get("body", b"")
            size += len(chunk)
            if size > limit:
                return await send_json(send, 413, {"detail": m.BODY_TOO_LARGE})
            chunks.append(chunk)
            more = msg.get("more_body", False)
        body = b"".join(chunks)
        replayed = False

        async def replay():
            nonlocal replayed
            if not replayed:
                replayed = True
                return {"type": "http.request", "body": body, "more_body": False}
            return await receive()

        await self.app(scope, replay, send)
