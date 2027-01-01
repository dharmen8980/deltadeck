"""Header names and values. The token header names must match the client's
(web/src/lib/api/routes.ts HEADERS); the history headers are read by the editor's history view."""

from __future__ import annotations

# response header dicts (FastAPI responses); each call site picks its own set (none by default)
NO_STORE = {"Cache-Control": "no-store"}
NO_CACHE = {"Cache-Control": "no-cache"}
SSE_HEADERS = {"Cache-Control": "no-cache", "X-Accel-Buffering": "no"}  # no proxy buffering of the stream

HISTORY_TRUNCATED = "X-History-Truncated"
HISTORY_SHA256 = "X-History-Sha256"
HISTORY_SIZE = "X-History-Size"

# raw ASGI names (lower-case bytes, as in scope["headers"])
EDIT_TOKEN_HEADER = b"x-edit-token"
ROOT_TOKEN_HEADER = b"x-root-token"
SEC_FETCH_SITE = b"sec-fetch-site"
SAME_ORIGIN = b"same-origin"
ORIGIN = b"origin"
CONTENT_TYPE = b"content-type"
CONTENT_LENGTH = b"content-length"
JSON_TYPE = b"application/json"
MULTIPART_TYPE = b"multipart/form-data"
NO_STORE_HEADER = (b"cache-control", b"no-store")


def allow_header(methods) -> tuple[bytes, bytes]:
    """The Allow header of a 405 from pure ASGI code, in the order given ("GET, HEAD")."""
    return b"allow", ", ".join(methods).encode()
