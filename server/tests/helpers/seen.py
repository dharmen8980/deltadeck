"""Requests against /api/seen* for a folder-switching client (see seen/conftest.py)."""

from helpers.roots import post


def seen_post(c, op, body, **kw):
    return post(c, f"/api/seen/{op}", {"root": c.root, **body}, **kw)


def load(c, root=None):
    r = c.get("/api/seen", params={"root": root or c.root})
    assert r.status_code == 200, r.text
    return {x["path"]: x for x in r.json()["records"]}


def snap(c, path):
    r = c.get("/api/seen/snapshot", params={"root": c.root, "path": path})
    assert r.status_code == 200, r.text
    return r.json()["snapshot"]
