"""The server process in desktop mode: the ready line on stdout once uvicorn listens, and a stdin
watchdog (the shell keeps our stdin open; EOF means it quit or died)."""

from __future__ import annotations

import os
import sys
import threading

READY_PREFIX = "DELTADECK_READY"
HARD_EXIT_S = 3.0
GRACEFUL_S = 2  # uvicorn timeout_graceful_shutdown in desktop mode (< HARD_EXIT_S)


def ready_line(port: int) -> str:
    return f"{READY_PREFIX} http://127.0.0.1:{port}/"


def bound_port(server, fallback: int) -> int:
    for srv in getattr(server, "servers", None) or []:
        for sock in getattr(srv, "sockets", None) or []:
            try:
                return int(sock.getsockname()[1])
            except (OSError, IndexError, TypeError, ValueError):
                pass
    return fallback


def make_server(config, port: int):
    """uvicorn.Server that prints the ready line once its sockets listen (startup complete)."""
    import uvicorn

    class DesktopServer(uvicorn.Server):
        async def startup(self, sockets=None) -> None:
            await super().startup(sockets=sockets)
            if self.started and not self.should_exit:
                print(ready_line(bound_port(self, port)), flush=True)

    return DesktopServer(config)


def _stdin_eof(stream) -> None:
    try:
        while stream.read(65536):
            pass
    except (OSError, ValueError):
        pass


def start_stdin_watchdog(server, *, stream=None, hard_exit_s: float = HARD_EXIT_S) -> threading.Thread:
    """Daemon thread: stdin EOF -> server.should_exit (graceful), then os._exit(0) after hard_exit_s."""
    stream = stream if stream is not None else getattr(sys.stdin, "buffer", sys.stdin)

    def run() -> None:
        _stdin_eof(stream)
        server.should_exit = True  # before any I/O: stderr may be a broken pipe once the shell died
        t = threading.Timer(hard_exit_s, os._exit, (0,))
        t.daemon = True
        t.start()
        try:
            print("[deltadeck] stdin closed (desktop app gone): shutting down", file=sys.stderr, flush=True)
        except (OSError, ValueError):
            pass

    th = threading.Thread(target=run, name="stdin-watchdog", daemon=True)
    th.start()
    return th
