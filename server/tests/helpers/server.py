"""Running apps: a TestClient over create_app, a real uvicorn server on a thread, and polling."""

import contextlib
import socket
import threading
import time

import uvicorn
from deltadeck.api.app import create_app
from deltadeck.config import Settings
from fastapi.testclient import TestClient

from helpers.hiding import write_hiding


@contextlib.contextmanager
def running(root, *, watch=False, reconcile_interval=0, hide_git=False, hide_dot=True, **kw):
    """hide_git=True: the folder hides git-ignored files; hide_dot=False: it shows dotfiles (saved
    in a data dir next to the root unless one is given)."""
    if hide_git or not hide_dot:
        kw.setdefault("data_dir", str(root) + "-data")
        write_hiding(root, kw["data_dir"], hide_git=hide_git, hide_dot=hide_dot)
    settings = Settings.make(str(root), watch=watch, reconcile_interval=reconcile_interval,
                             ui_dir=str(root) + "-no-ui", **kw)
    app = create_app(settings)
    with TestClient(app, base_url="http://127.0.0.1") as client:
        wait_until(lambda: not app.state.index.indexing, timeout=10)
        yield client


def wait_until(pred, timeout=15.0, interval=0.1):
    deadline = time.monotonic() + timeout
    while True:
        result = pred()
        if result:
            return result
        if time.monotonic() > deadline:
            raise AssertionError("condition not met within timeout")
        time.sleep(interval)


def free_port() -> int:
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def start_server(app, port, **config) -> tuple[uvicorn.Server, threading.Thread]:
    """A real uvicorn server for `app` on a background thread (for SSE and lifespan tests); wait for
    `server.started`, then stop it with stop_server."""
    config.setdefault("timeout_graceful_shutdown", 2)
    server = uvicorn.Server(uvicorn.Config(app, host="127.0.0.1", port=port, log_level="warning", **config))
    th = threading.Thread(target=server.run, daemon=True)
    th.start()
    return server, th


def stop_server(server: uvicorn.Server, th: threading.Thread, timeout: float = 10) -> None:
    server.should_exit = True
    th.join(timeout)
