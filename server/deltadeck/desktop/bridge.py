"""Client of the desktop shell's loopback bridge: POST JSON to http://127.0.0.1:<bridge port> with
`Authorization: Bearer <token>`, one request per connection. Stdlib only (asyncio streams)."""

from __future__ import annotations

import asyncio
import json
from urllib.parse import urlsplit

from ..core.units import KB, MB

REQUEST_MAX = 1 * MB  # the bridge refuses bigger bodies
RESPONSE_MAX = 512 * MB  # base64 PDF
BRIDGE_STREAM_LIMIT = 64 * KB  # asyncio stream buffer, and the read size of a body sent until EOF
TOKEN_MIN = 16  # characters of DELTADECK_BRIDGE_TOKEN
PRINTABLE_FIRST, PRINTABLE_END = 33, 127  # the token's characters: printable ASCII, no space
STATUS_LINE_PARTS = 2  # "HTTP/1.x" and the status code (the reason phrase is optional)


class BridgeError(Exception):
    def __init__(self, detail: str, status: int | None = None):
        super().__init__(detail)
        self.detail = detail
        self.status = status  # HTTP status from the bridge, None: no answer


def check_bridge(url: str, token: str) -> str | None:
    """Why the bridge env is unusable, or None."""
    if not url or not token:
        return "--desktop needs DELTADECK_BRIDGE_URL and DELTADECK_BRIDGE_TOKEN (set by the desktop app)"
    try:
        u = urlsplit(url)
        port = u.port
    except ValueError:
        return f"DELTADECK_BRIDGE_URL is not a valid URL: {url[:100]!r}"
    if u.scheme != "http" or u.hostname != "127.0.0.1" or not port or u.path not in ("", "/") \
            or u.query or u.fragment or u.username or u.password:
        return f"DELTADECK_BRIDGE_URL must be http://127.0.0.1:<port>, got {url[:100]!r}"
    if len(token) < TOKEN_MIN or not all(PRINTABLE_FIRST <= ord(c) < PRINTABLE_END for c in token):
        return "DELTADECK_BRIDGE_TOKEN must be at least 16 printable ASCII characters"
    return None


class BridgeClient:
    """Minimal HTTP/1.1 client for the bridge: one POST per connection (Connection: close)."""

    def __init__(self, url: str, token: str):
        err = check_bridge(url, token)
        if err:
            raise ValueError(err)
        u = urlsplit(url)
        self.port: int = u.port  # type: ignore[assignment]
        self._token = token

    def __repr__(self) -> str:  # never show the token
        return f"BridgeClient(http://127.0.0.1:{self.port})"

    async def post(self, path: str, payload: dict, *, timeout: float) -> tuple[int, dict]:
        """-> (status, JSON object). TimeoutError past `timeout`; BridgeError if unreachable / garbled."""
        return await asyncio.wait_for(self._post(path, payload), timeout)

    async def _post(self, path: str, payload: dict) -> tuple[int, dict]:
        body = json.dumps(payload, ensure_ascii=False).encode()
        if len(body) > REQUEST_MAX:
            raise BridgeError("bridge request too large")
        head = (f"POST {path} HTTP/1.1\r\nHost: 127.0.0.1:{self.port}\r\n"
                f"Authorization: Bearer {self._token}\r\nContent-Type: application/json\r\n"
                f"Content-Length: {len(body)}\r\nAccept: application/json\r\nConnection: close\r\n\r\n")
        try:
            reader, writer = await asyncio.open_connection("127.0.0.1", self.port, limit=BRIDGE_STREAM_LIMIT)
        except OSError as e:
            raise BridgeError(f"desktop bridge unreachable: {e.strerror or e}") from e
        try:
            writer.write(head.encode("latin-1") + body)
            await writer.drain()
            status, data = await _read_response(reader)
        except (OSError, asyncio.IncompleteReadError, asyncio.LimitOverrunError, ValueError) as e:
            raise BridgeError(f"bad answer from the desktop bridge: {type(e).__name__}") from e
        finally:
            writer.close()
            try:
                await writer.wait_closed()
            except (OSError, asyncio.CancelledError):
                pass
        try:
            obj = json.loads(data) if data else {}
        except ValueError:
            obj = None
        if not isinstance(obj, dict):
            raise BridgeError(f"desktop bridge answered HTTP {status} without a JSON object", status)
        return status, obj


async def _read_response(reader: asyncio.StreamReader) -> tuple[int, bytes]:
    line = await reader.readline()
    parts = line.decode("latin-1").split(None, 2)
    if len(parts) < STATUS_LINE_PARTS or not parts[0].startswith("HTTP/1.") or not parts[1].isdigit():
        raise ValueError("bad status line")
    status = int(parts[1])
    headers: dict[str, str] = {}
    while True:
        h = await reader.readline()
        if h in (b"\r\n", b"\n"):
            break
        if not h:
            raise ValueError("truncated headers")
        k, _, v = h.decode("latin-1").partition(":")
        headers[k.strip().lower()] = v.strip()
    if "chunked" in headers.get("transfer-encoding", "").lower():
        out = bytearray()
        while True:
            size = int((await reader.readline()).split(b";", 1)[0].strip() or b"x", 16)
            if size == 0:
                break
            if len(out) + size > RESPONSE_MAX:
                raise ValueError("response too large")
            out += await reader.readexactly(size)
            await reader.readexactly(2)  # CRLF
        return status, bytes(out)
    if "content-length" in headers:
        n = int(headers["content-length"])
        if not 0 <= n <= RESPONSE_MAX:
            raise ValueError("response too large")
        return status, await reader.readexactly(n)
    out = bytearray()  # Connection: close, body until EOF
    while chunk := await reader.read(BRIDGE_STREAM_LIMIT):
        out += chunk
        if len(out) > RESPONSE_MAX:
            raise ValueError("response too large")
    return status, bytes(out)


def bridge_detail(obj: dict, status: int) -> str:
    """The error text of a bridge answer that is not a success."""
    err = obj.get("error")
    d = obj.get("detail") or (err.get("detail") if isinstance(err, dict) else err)
    return str(d)[:300] if d else f"HTTP {status}"
