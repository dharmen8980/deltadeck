"""The folder-switching app (RootSwitcher): a TestClient over it, root-token POSTs, canonical paths,
a fake folder picker and the tree's file paths."""

import asyncio
import contextlib
import json

from deltadeck.config import Settings
from deltadeck.roots import RootSwitcher
from fastapi.testclient import TestClient


@contextlib.contextmanager
def outer(root, data_dir, *, picker=None, ui_dir=None, **kw):
    kw.setdefault("watch", False)
    kw.setdefault("reconcile_interval", 0)
    s = Settings.make(str(root) if root is not None else None, data_dir=str(data_dir),
                      ui_dir=ui_dir or str(data_dir) + "-no-ui", **kw)
    sw = RootSwitcher(s, picker=picker)
    with TestClient(sw, base_url="http://127.0.0.1") as c:
        c.sw = sw
        cfg = c.get("/api/config").json()
        c.root_token = cfg.get("root_token")
        yield c


def post(c, path, body=None, token=True, **headers):
    h = {"Content-Type": "application/json", **headers}
    if token:
        h["X-Root-Token"] = c.root_token if token is True else token
    return c.post(path, content=json.dumps(body if body is not None else {}), headers=h)


def canon(p):
    from deltadeck.fs.pathnames import canonical_path
    return canonical_path(str(p))


class FakePicker:
    """Async picker returning queued answers (None = cancel); never opens a dialog."""

    def __init__(self, *answers):
        self.answers = list(answers)
        self.calls = 0
        self.gate: asyncio.Event | None = None

    async def __call__(self):
        self.calls += 1
        if self.gate is not None:
            while not self.gate.is_set():
                await asyncio.sleep(0.01)
        return self.answers.pop(0) if self.answers else None


def tree_files(c):
    """The file paths /api/tree lists."""
    return {f["path"] for f in c.get("/api/tree").json()["files"]}
