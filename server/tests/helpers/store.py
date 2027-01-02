"""Stores and editing apps: a scanned Store, an editing client and its recovery store, one watcher
batch applied to a store."""

import contextlib
from pathlib import Path

from deltadeck.config import Settings
from deltadeck.fs.guard import PathGuard
from deltadeck.fs.pathnames import canonical_path
from deltadeck.tree import Store
from deltadeck.watch.watcher import _apply_batch

from helpers.server import running


def make_store(root, data_dir=None, **kw):
    """A fully scanned Store of `root` (data dir next to it unless given)."""
    settings = Settings.make(canonical_path(str(root)), data_dir=canonical_path(str(data_dir or root.parent / "d")),
                             **kw)
    store = Store(PathGuard(settings))
    store.full_scan()
    return store


@contextlib.contextmanager
def editing(root, data_dir, **kw):
    """A running app with editing enabled; the client sends the edit token on every request."""
    kw.setdefault("allow_edit", True)
    with running(root, data_dir=str(data_dir), **kw) as c:
        cfg = c.get("/api/config").json()
        c.token = cfg.get("edit_token")
        if c.token:
            c.headers["X-Edit-Token"] = c.token
        yield c


def store_of(client):
    """The per-root recovery store (<data>/roots/<key>) of a running editing client."""
    return Path(client.app.state.settings.store_dir)


async def apply_batch(store, paths):
    """The changes one watcher batch that touched `paths` produces (an on_change that collects them)."""
    got = []

    async def on_change(ch):
        got.append(ch)

    await _apply_batch(store, on_change, [(1, str(p)) for p in paths], None)
    return got
