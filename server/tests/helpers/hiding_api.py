"""Requests against /api/hiding*, /api/tree and /api/search: a folder-switching client (see
hiding/conftest.py) for update, state, the listing, counts and search; tree_of for a running app."""

from helpers.roots import canon, post
from helpers.server import wait_until


def upd(c, body=None, **kw):
    return post(c, "/api/hiding/update", {"root": c.root, **(body or {})}, **kw)


def state(c):
    r = c.get("/api/hiding", params={"root": c.root})
    assert r.status_code == 200, r.text
    assert r.headers["cache-control"] == "no-store"
    return r.json()


def files(c):
    """(the tree's file paths, {path: entry} of the store's topmost hidden items)."""
    t = c.get("/api/tree").json()
    store = c.sw.app.state.store
    with store._state_lock:
        hid = {h.path: h.to_json() for h in store.hidden.values()}
    assert t["hidden_count"] == len(hid)
    return {f["path"] for f in t["files"]}, hid


def items(c, **headers):
    r = c.get("/api/hiding/items", params={"root": c.root}, headers=headers)
    assert r.status_code == 200, r.text
    assert r.headers["cache-control"] == "no-store"
    return r.json()


def rows(c):
    return {r["path"]: r for r in items(c)["rows"]}


def counts(c, *paths):
    r = c.get("/api/hiding/count", params={"root": c.root, "path": list(paths)})
    assert r.status_code == 200, r.text
    assert r.headers["cache-control"] == "no-store"
    return r.json()["counts"]


def search(c, q):
    c.sw.app.state.index_flush(10)  # a hide or show updates the index in the background
    return [x["path"] for x in c.get("/api/search", params={"q": q}).json()["content"]]


def drain(q):
    out = []
    while not q.empty():
        out.append(q.get_nowait())
    return out


def started(c, repo):
    c.root = canon(repo)
    wait_until(lambda: not c.sw.app.state.index.indexing, timeout=10)
    return c.sw.app.state.store


def tree_of(c, hidden=False):
    """(files, dirs, {path: entry} of the store's topmost hidden items; the tree only counts them)."""
    t = c.get("/api/tree").json()
    store, reveal = c.app.state.store, c.app.state.settings.allow_reveal
    with store._state_lock:
        hid = {h.path: h.to_json() for h in store.hidden.values() if reveal or h.reason != "deny"}
    assert "hidden" not in t and t["hidden_count"] == len(hid)
    hid = hid if hidden else {}
    return {f["path"] for f in t["files"]}, set(t["dirs"]), hid

