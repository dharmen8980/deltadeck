"""Playwright handlers that keep the headless Chrome on this server's own origin: other HTTP(S)
requests are aborted and other WebSockets closed."""

from __future__ import annotations

import logging
from urllib.parse import urlsplit

LOG_NAME = "deltadeck.pdf"  # shared with renderer
log = logging.getLogger(LOG_NAME)

URL_LOG_MAX = 200  # chars of a blocked URL in the log
WS_POLICY_VIOLATION = 1008  # WebSocket close code


def same_origin(url: str, origin: str) -> bool:
    try:
        u, o = urlsplit(url), urlsplit(origin)
    except ValueError:
        return False
    return (u.scheme, (u.hostname or "").lower(), u.port) == (o.scheme, o.hostname, o.port)


def make_route_guard(origin: str, blocked=None):
    """Playwright route handler: continue requests to `origin`, abort everything else."""

    async def handler(route, request=None) -> None:
        url = (request or route.request).url
        if same_origin(url, origin):
            await route.continue_()
        else:
            if blocked is not None:
                blocked.append(url)
            log.warning("pdf: blocked request to %s", url[:URL_LOG_MAX])
            await route.abort("blockedbyclient")

    return handler


def make_ws_guard(origin: str, blocked=None):
    """Playwright WebSocket route handler: the viewer serves no WebSockets, so every
    socket is closed before it connects (an own-origin one is passed through)."""

    ws_origin = "ws" + origin[len("http"):]

    async def handler(ws) -> None:
        url = ws.url
        if same_origin(url, ws_origin):
            ws.connect_to_server()
            return
        if blocked is not None:
            blocked.append(url)
        log.warning("pdf: blocked WebSocket to %s", url[:URL_LOG_MAX])
        await ws.close(code=WS_POLICY_VIOLATION, reason="blocked")

    return handler
