"""Existing .env files can be edited after reveal; they stay protected otherwise (no history copy,
never searched) and keys, --deny files, creating and renaming stay refused."""

import hashlib
import os

from helpers.fs import write
from helpers.server import running
from helpers.store import editing, store_of

SECRET = "API_KEY=zqenvoldsecret\n"


def sha(text: str) -> str:
    return hashlib.sha256(text.encode()).hexdigest()


def save(c, path, content, base, **kw):
    return c.put("/api/edit/file", json={"path": path, "content": content, "base_sha256": base, **kw})


def make(root):
    write(root / ".env", SECRET)
    write(root / "sub" / ".env.local", SECRET)
    write(root / "server.pem", "zqpemsecret\n")
    write(root / "id.key", "zqkeysecret\n")
    write(root / "a.md", "# A\n")


def all_bytes(path) -> bytes:
    out = b""
    for dirpath, _dirs, files in os.walk(path):
        for n in files:
            with open(os.path.join(dirpath, n), "rb") as f:
                out += f.read()
    return out


def test_save_env_after_reveal(root, data_dir):
    make(root)
    with editing(root, data_dir) as c:
        info = c.get("/api/file?path=.env&reveal=1").json()
        assert info["hidden"] == "deny" and info["editable"] is True
        assert "editable" not in c.get("/api/file?path=server.pem&reveal=1").json()
        cur = c.get("/api/content?path=.env&reveal=1").json()
        assert cur["sha256"] == sha(SECRET)
        # the version check works as for any file
        r = save(c, ".env", "API_KEY=zqenvnew\n", sha("stale"))
        assert r.status_code == 409 and r.json()["detail"].startswith("file changed")
        assert save(c, ".env", "x", None).status_code == 409
        r = save(c, ".env", "API_KEY=zqenvnew\n", cur["sha256"])
        assert r.status_code == 200, r.text
        assert r.json()["history_id"] is None and r.json()["sha256"] == sha("API_KEY=zqenvnew\n")
        assert (root / ".env").read_text() == "API_KEY=zqenvnew\n"
        # case-insensitive lookup, nested folders
        r = save(c, "sub/.ENV.LOCAL", "B=zqenvnested\n", sha(SECRET))
        assert r.status_code == 200 and r.json()["path"] == "sub/.env.local"
        # still protected: hidden, not searched, no history, not served raw
        assert c.get("/api/content?path=.env").status_code == 403
        assert c.get("/api/raw?path=.env").status_code == 403
        for w in ("zqenvnew", "zqenvnested", "zqenvoldsecret"):
            assert c.get("/api/search", params={"q": w}).json()["content"] == [], w
        assert not {".env", "sub/.env.local"} & {f["path"] for f in c.get("/api/tree").json()["files"]}
        assert c.get("/api/edit/history", params={"path": ".env"}).status_code == 403
        assert not list(root.glob(".deltadeck-tmp-*"))
        # no copy of the old or new content anywhere in the data dir (recovery store, audit log, seen)
        blob = all_bytes(data_dir)
        for w in (b"zqenvoldsecret", b"zqenvnew", b"zqenvnested"):
            assert w not in blob, w
        assert sha("API_KEY=zqenvnew\n").encode() not in blob
        hist = store_of(c) / "history"
        assert not hist.exists() or not any(p.is_file() for p in hist.rglob("*"))


def test_env_edit_refusals(root, data_dir):
    make(root)
    write(root / "custom.env.txt", "zqcustom\n")
    with editing(root, data_dir, deny=["*.env.txt", ".env.staging"]) as c:
        for rel, text in (("server.pem", "zqpemsecret\n"), ("id.key", "zqkeysecret\n"),
                          ("custom.env.txt", "zqcustom\n")):
            assert save(c, rel, "x", sha(text)).status_code == 403, rel
        write(root / ".env.staging", "S=1\n")  # a --deny pattern wins over the built-in one
        assert save(c, ".env.staging", "x", sha("S=1\n")).status_code == 403
        # creating, renaming to or from, copying, deleting: refused
        for rel in (".env.new", "sub/.env", "nope/.env"):
            assert save(c, rel, "x", None, create=True).status_code == 403, rel
            assert not (root / rel).exists()
        assert c.post("/api/edit/move", json={"from": "a.md", "to": ".env.prod"}).status_code == 403
        assert c.post("/api/edit/move", json={"from": ".env", "to": "b.md"}).status_code == 403
        assert c.post("/api/edit/copy", json={"from": ".env", "to": "b.md"}).status_code == 403
        assert c.post("/api/edit/delete", json={"path": ".env"}).status_code == 403
        assert c.post("/api/edit/delete", json={"path": "sub"}).status_code == 403
        assert (root / ".env").read_text() == SECRET
        # a symlink named .env is not written through
        os.symlink("a.md", root / ".env.link")
        assert save(c, ".env.link", "x", sha("# A\n")).status_code == 403
        assert (root / "a.md").read_text() == "# A\n"


def test_env_edit_needs_reveal_and_editing(root, data_dir):
    make(root)
    with editing(root, data_dir, allow_reveal=False) as c:
        assert c.get("/api/file?path=.env&reveal=1").status_code == 403
        assert save(c, ".env", "x", sha(SECRET)).status_code == 403
    with running(root, data_dir=str(data_dir)) as c:  # read-only
        assert "editable" not in c.get("/api/file?path=.env&reveal=1").json()
        assert save(c, ".env", "x", sha(SECRET)).status_code in (403, 404, 405)
    with editing(root, data_dir, no_default_deny=True, deny=[".env"]) as c:
        assert save(c, ".env", "x", sha(SECRET)).status_code == 403
    assert (root / ".env").read_text() == SECRET
