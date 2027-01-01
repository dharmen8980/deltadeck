"""Browser-facing defences: the loopback Host/Origin checks, the same-site test of a request and
SecurityMiddleware (method allowlist outside the gated areas, security headers on every reply)."""

from __future__ import annotations

import json
from urllib.parse import urlsplit

from fastapi import Request

from .constants import ALLOWED_HOSTS, DEV_UI_PORT, READ_METHODS, SECURITY_HEADERS
from .headers import allow_header
from .messages import INVALID_FORWARDED_HOST, METHOD_NOT_ALLOWED
from .paths import is_edit_path, is_gated_path
from .responses import send_body

SAME_SITE_VALUES = ("same-origin", "none")  # Sec-Fetch-Site of the viewer's own requests or a typed URL


def loopback_origins(port: int) -> set[str]:
    """The Origins the gates accept: the viewer itself and the `next dev` server, on either host name."""
    return {f"http://{h}:{p}" for h in ALLOWED_HOSTS for p in (port, DEV_UI_PORT)}


def host_only(value: str) -> str:
    value = value.strip().lower()
    if value.startswith("["):
        return value.split("]", 1)[0] + "]"
    return value.rsplit(":", 1)[0] if value.count(":") == 1 else value


def forwarded_hosts_ok(scope) -> bool:
    """DNS-rebinding defence behind the `next dev` proxy: the proxy rewrites Host to
    127.0.0.1 but reports the browser's Host in X-Forwarded-Host, so check that too."""
    for k, v in scope.get("headers", []):
        if k.lower() in (b"x-forwarded-host", b"forwarded"):
            text = v.decode("latin-1")
            if k.lower() == b"forwarded":
                vals = [p.split("=", 1)[1].strip('"') for part in text.split(",")
                        for p in part.split(";") if p.strip().lower().startswith("host=")]
            else:
                vals = text.split(",")
            if any(host_only(h) not in ALLOWED_HOSTS for h in vals if h.strip()):
                return False
    return True


def same_site_request(request: Request) -> bool:
    """True unless the browser says the request came from another site: Sec-Fetch-Site must be
    absent, 'same-origin' or 'none' (typed URL), and Origin absent or a loopback origin (the
    viewer itself or the `next dev` server on another loopback port)."""
    sfs = request.headers.get("sec-fetch-site")
    if sfs is not None and sfs.strip().lower() not in SAME_SITE_VALUES:
        return False
    origin = request.headers.get("origin")
    if origin is not None:
        try:
            u = urlsplit(origin.strip())
            ok = u.scheme == "http" and (u.hostname or "") in ALLOWED_HOSTS and not u.path.strip("/")
            u.port  # noqa: B018 - raises on a malformed port
        except ValueError:
            return False
        if not ok:
            return False
    return True


def _compact(msg: str) -> bytes:
    return json.dumps({"detail": msg}, separators=(",", ":")).encode()


class SecurityMiddleware:
    """Pure ASGI: refuse non-GET/HEAD (except below /api/edit, which EditGate guards, and, with
    roots=True, below /api/roots, /api/seen and /api/hiding, which RootGate guards), add security
    headers to every response."""

    def __init__(self, app, *, roots: bool = False):
        self.app = app
        self.roots = roots

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        if (scope["method"] not in READ_METHODS and not is_edit_path(scope["path"])
                and not (self.roots and is_gated_path(scope["path"]))):
            return await send_body(send, 405, _compact(METHOD_NOT_ALLOWED),
                                   (allow_header(READ_METHODS), *SECURITY_HEADERS))
        if not forwarded_hosts_ok(scope):
            return await send_body(send, 400, _compact(INVALID_FORWARDED_HOST), SECURITY_HEADERS)

        async def wrapped(message):
            if message["type"] == "http.response.start":
                headers = list(message.get("headers", []))
                names = {k.lower() for k, _ in headers}
                for h in SECURITY_HEADERS:  # a loop: a generator costs ~0.5 us on every response
                    if h[0] not in names:
                        headers.append(h)
                message = {**message, "headers": headers}
            await send(message)

        await self.app(scope, receive, wrapped)
