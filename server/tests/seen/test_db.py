"""What the changes history keeps (deltadeck.seen): commits by digest, clear, since and forget,
renames, limits and pruning, and a full disk."""

import hashlib
import sqlite3

from deltadeck.seen import SeenDB
from helpers.fs import write
from helpers.roots import canon, outer, post
from helpers.seen import load, seen_post, snap

# -- commit by digest (page unload, body over the keepalive cap) --------------------------------


def sha(text):
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def test_commit_by_digest_match(c, two):
    a, _ = two
    text = "# big\n" + "line \u00e9 \U0001f600\n" * 5000
    write(a / "big.md", text)
    seen_post(c, "commit", {"path": "big.md", "mtime": 1, "size": 1, "text": "older"})
    r = seen_post(c, "commit", {"path": "big.md", "mtime": 2, "size": 3, "textSha256": sha(text)})
    assert r.status_code == 200, r.text
    s = snap(c, "big.md")
    assert s["text"] == text and s["mtime"] == 2 and s["size"] == 3
    # invalid UTF-8 on disk: the UI saw it with U+FFFD, like /api/content serves it
    (a / "bad.txt").write_bytes(b"ok \xff\xfe end\n")
    shown = c.get("/api/content", params={"path": "bad.txt"}).json()["text"]
    assert seen_post(c, "commit", {"path": "bad.txt", "mtime": 1, "size": 9, "textSha256": sha(shown)}).status_code == 200
    assert snap(c, "bad.txt")["text"] == shown
    # `text` wins over the digest
    seen_post(c, "commit", {"path": "big.md", "mtime": 3, "size": 3, "text": "given", "textSha256": sha(text)})
    assert snap(c, "big.md")["text"] == "given"


def test_commit_by_digest_mismatch_drops_the_copy(c, two):
    a, _ = two
    seen_post(c, "commit", {"path": "a.md", "mtime": 1, "size": 6, "text": "alpha\n"})
    write(a / "a.md", "changed again\n")  # the file moved on after the user saw "seen\n"
    r = seen_post(c, "commit", {"path": "a.md", "mtime": 5, "size": 5, "textSha256": sha("seen\n")})
    assert r.status_code == 200
    assert snap(c, "a.md") is None and load(c)["a.md"]["mtime"] == 5


def test_commit_by_digest_missing_and_oversize(c, two):
    a, _ = two
    # missing file: refused like any commit, nothing recorded
    r = seen_post(c, "commit", {"path": "gone.md", "mtime": 1, "size": 1, "textSha256": sha("x")})
    assert r.status_code == 404 and "gone.md" not in load(c)
    # over the /api/content limit: the record is kept without a copy, the file is never stored
    big = "x" * (2 * 1024 * 1024 + 1)
    write(a / "huge.txt", big)
    seen_post(c, "commit", {"path": "huge.txt", "mtime": 1, "size": 1, "text": "stale"})
    r = seen_post(c, "commit", {"path": "huge.txt", "mtime": 2, "size": len(big), "textSha256": sha(big)})
    assert r.status_code == 200
    assert snap(c, "huge.txt") is None and load(c)["huge.txt"]["mtime"] == 2
    # a malformed digest is a validation error
    for bad in ("abc", sha("x").upper(), "g" * 64, 5):
        assert seen_post(c, "commit", {"path": "a.md", "mtime": 1, "size": 1, "textSha256": bad}).status_code == 422


# -- clear ---------------------------------------------------------------------------------------

def test_clear(tmp_path, two):
    a, b = two
    dd = tmp_path / "data"
    with outer(a, dd) as c:
        c.root = canon(a)
        for p in ("a.md", "docs/x.md"):
            seen_post(c, "commit", {"path": p, "mtime": 1, "size": 2, "text": p})
        c.sw.seen.commit(canon(b), "b.md", 1, 1, "beta")  # another root's history is untouched
        q = c.sw.app.state.store.subscribe()
        since0 = c.get("/api/seen", params={"root": c.root}).json()["since"]
        r = seen_post(c, "clear", {"client": "tab-1"})
        since = r.json()["since"]
        assert r.status_code == 200 and r.json() == {"cleared": 2, "since": since} and since >= since0
        assert load(c) == {} and snap(c, "a.md") is None
        assert c.get("/api/seen", params={"root": c.root}).json()["since"] == since  # history starts again
        assert q.get_nowait() == ("seen", {"paths": [], "client": "tab-1", "cleared": True, "since": since})
        assert seen_post(c, "clear", {}).json()["cleared"] == 0
        assert q.get_nowait()[1]["cleared"] is True
        assert c.sw.seen.snapshot(canon(b), "b.md")["text"] == "beta"
        # a stale root is refused
        assert post(c, "/api/seen/clear", {"root": canon(b)}).status_code == 409
        assert c.sw.seen.load(canon(b))


# -- new files: since, forget ---------------------------------------------------------------------

def test_since_is_set_once_per_root(c, two):
    _, b = two
    first = c.get("/api/seen", params={"root": c.root}).json()["since"]
    assert first > 0
    assert c.get("/api/seen", params={"root": c.root}).json()["since"] == first  # kept
    assert c.sw.seen.since(canon(b)) >= first  # per root


def test_forget(c):
    for p in ("a.md", "docs/x.md"):
        seen_post(c, "commit", {"path": p, "mtime": 1, "size": 2, "text": p})
    q = c.sw.app.state.store.subscribe()
    r = seen_post(c, "forget", {"client": "tab-1", "paths": ["a.md", ".env", "nope.md"]})
    assert r.status_code == 200
    assert set(load(c)) == {"docs/x.md"}
    assert snap(c, "a.md")["text"] == "a.md"  # snapshots are kept
    ev = q.get_nowait()
    assert ev[0] == "seen" and ev[1]["forgotten"] is True and ".env" not in ev[1]["paths"]
    assert seen_post(c, "forget", {"paths": []}).status_code == 200


# -- rename --------------------------------------------------------------------------------------

def test_rename_file_and_folder(c):
    for p in ("a.md", "docs/x.md", "docs/sub/y.md"):
        seen_post(c, "commit", {"path": p, "mtime": 1, "size": 2, "text": f"text of {p}"})
    db_add = c.sw.seen  # a record that only shares the prefix string must not move
    db_add.mark(c.root, [("docsy.md", 1, 1)])
    r = seen_post(c, "rename", {"from": "docs", "to": "notes/docs"})
    assert r.status_code == 200 and r.json() == {"moved": 2}
    assert set(load(c)) == {"a.md", "notes/docs/x.md", "notes/docs/sub/y.md", "docsy.md"}
    assert snap(c, "notes/docs/sub/y.md")["text"] == "text of docs/sub/y.md"
    assert snap(c, "docs/x.md") is None
    # exact file rename replaces a record already at the target
    seen_post(c, "rename", {"from": "a.md", "to": "docsy.md"})
    recs = load(c)
    assert "a.md" not in recs and recs["docsy.md"]["mtime"] == 1 and recs["docsy.md"]["size"] == 2
    assert snap(c, "docsy.md")["text"] == "text of a.md"
    assert seen_post(c, "rename", {"from": "nothing", "to": "else"}).json() == {"moved": 0}
    assert seen_post(c, "rename", {"from": "docsy.md", "to": "docsy.md"}).json() == {"moved": 0}


# -- limits and pruning --------------------------------------------------------------------------

def test_limits_and_pruning(tmp_path):
    db = SeenDB(str(tmp_path / "d"), snapshot_max_chars=10, snapshots_total_chars=25, snapshots_max=3,
                seen_max_per_root=4)
    r = "/root"
    db.commit(r, "big", 1, 1, "x" * 11)  # over the per-snapshot limit: record kept, no text
    assert db.snapshot(r, "big") is None and [x["path"] for x in db.get(r, ["big"])] == ["big"]
    db.commit(r, "emoji", 1, 1, "\U0001f600" * 5)  # 10 UTF-16 units: fits
    assert db.snapshot(r, "emoji")["text"] == "\U0001f600" * 5
    db.commit(r, "emoji2", 1, 1, "\U0001f600" * 6)  # 12 units: too long
    assert db.snapshot(r, "emoji2") is None
    # total chars: 10 + 10 + 10 > 25 -> the oldest snapshot goes
    db.commit(r, "s1", 1, 1, "a" * 10)
    db.commit(r, "s2", 1, 1, "b" * 10)
    assert db.snapshot(r, "emoji") is None and db.snapshot(r, "s1") and db.snapshot(r, "s2")
    # count: at most 3 snapshots (across roots)
    db.commit("/other", "o1", 1, 1, "c")
    db.commit("/other", "o2", 1, 1, "d")
    assert db.snapshot(r, "s1") is None and db.snapshot(r, "s2") and db.snapshot("/other", "o2")
    # seen records: at most 4 per root, oldest first; other roots untouched
    assert len(db.load(r)) == 4  # big, emoji, emoji2, s1, s2 -> big dropped
    assert {x["path"] for x in db.load(r)} == {"emoji", "emoji2", "s1", "s2"}
    db.mark(r, [("m1", 1, 1), ("m2", 1, 1)])
    assert {x["path"] for x in db.load(r)} == {"s1", "s2", "m1", "m2"}
    assert {x["path"] for x in db.load("/other")} == {"o1", "o2"}
    db.close()


def test_disk_full_keeps_the_record(tmp_path, monkeypatch):
    db = SeenDB(str(tmp_path / "d"))
    db.commit("/r", "old", 1, 1, "old text")
    calls = []
    orig = db._write_commit

    def flaky(conn, root, path, mtime, size, text, now):
        calls.append(text)
        if len(calls) == 1:
            raise sqlite3.OperationalError("database or disk is full")
        return orig(conn, root, path, mtime, size, text, now)

    monkeypatch.setattr(db, "_write_commit", flaky)
    rec = db.commit("/r", "new", 2, 3, "new text")
    assert rec["path"] == "new" and calls == ["new text", None]
    assert db.snapshot("/r", "new") is None and [x["mtime"] for x in db.get("/r", ["new"])] == [2]
    db.close()
