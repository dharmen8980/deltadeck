"""HEAD versions and blame: denied files in history, renames, symlinks, and blame size limits."""

import os

import pytest
from deltadeck.git import blame, blob, status
from helpers.fs import write
from helpers.git import GIT, files_of, g
from helpers.server import running

pytestmark = pytest.mark.skipif(GIT is None, reason="git (2.32+) not available")


def test_file_head_versions(repo):
    write(repo / "docs" / "new.md", "brand new\n")
    (repo / "docs" / "old.md").unlink()
    write(repo / "bin.dat", b"\0\1\2")
    g(repo, "add", "bin.dat")
    g(repo, "commit", "-q", "-m", "bin")
    with running(repo) as c:
        same = c.get("/api/git/file", params={"path": "docs/keep.md"}).json()
        assert same["status"] is None and same["head"]["text"] == "same\n" and same["exists"]
        new = c.get("/api/git/file", params={"path": "docs/new.md"}).json()
        assert new["status"] == "??" and new["head"] is None
        gone = c.get("/api/git/file", params={"path": "docs/old.md"}).json()
        assert gone["status"] == "D" and not gone["exists"] and gone["head"]["text"] == "old\n"
        assert c.get("/api/git/file", params={"path": "bin.dat"}).json()["head"]["binary"] is True
        assert c.get("/api/git/file", params={"path": "docs/never.md"}).status_code == 404
        assert c.get("/api/git/file", params={"path": ".git/config"}).status_code == 403
        assert c.get("/api/git/file", params={"path": "/etc/passwd"}).status_code == 403
        assert c.get("/api/git/file").status_code == 400


def test_denied_file_in_history_is_refused(repo):
    (repo / "docs" / ".env").unlink()  # still in HEAD, deleted on disk
    g(repo, "rm", "-q", "--cached", "docs/.env")
    write(repo / ".ENV.PROD", "s\n")
    g(repo, "add", ".ENV.PROD")
    g(repo, "commit", "-q", "-m", "secret")
    os.unlink(repo / ".ENV.PROD")
    with running(repo) as c:
        for p in ("docs/.env", ".ENV.PROD", ".env.prod", "docs/./.env", "docs/x/../.env"):
            r = c.get("/api/git/file", params={"path": p})
            assert r.status_code in (400, 403), (p, r.text)
            assert "SECRET" not in r.text and "s\\n" not in r.text
            assert c.get("/api/git/blame", params={"path": p}).status_code in (400, 403, 404)
        assert ".ENV.PROD" not in files_of(c)


def test_renamed_file_head_version(repo):
    g(repo, "mv", "docs/keep.md", "docs/kept.md")
    write(repo / "docs" / "kept.md", "same\nmore\n")
    with running(repo) as c:
        f = files_of(c)["docs/kept.md"]
        assert f["status"] == "R" and f["origPath"] == "docs/keep.md"
        body = c.get("/api/git/file", params={"path": "docs/kept.md"}).json()
        assert body["origPath"] == "docs/keep.md" and body["head"]["text"] == "same\n"


def test_rename_from_denied_name_shows_nothing_of_it(repo):
    g(repo, "mv", "docs/.env", "docs/plain.txt")
    with running(repo) as c:
        f = files_of(c)["docs/plain.txt"]
        assert f["status"] == "A" and f["origPath"] is None and (f["added"], f["removed"]) == (1, 0)
        body = c.get("/api/git/file", params={"path": "docs/plain.txt"})
        assert body.json()["head"] is None and body.json()["origPath"] is None
        assert c.get("/api/git/file", params={"path": "docs/.env"}).status_code == 403
        assert ".env" not in c.get("/api/git/status").text


def test_symlink_to_denied_file_is_refused(repo):
    os.symlink("docs/.env", repo / "link.md")
    with running(repo) as c:
        assert c.get("/api/git/file", params={"path": "link.md"}).status_code == 403
        assert "link.md" not in files_of(c)


def test_blame(repo):
    write(repo / "docs" / "a.md", "# A\n\none\nTWO\nthree\n")
    g(repo, "commit", "-q", "-am", "second commit\n\nbody")
    write(repo / "docs" / "a.md", "# A\n\none\nTWO\nthree\nlocal\n")
    with running(repo) as c:
        b = c.get("/api/git/blame", params={"path": "docs/a.md"}).json()
        assert b["tracked"] and b["total"] == 6 and len(b["lines"]) == 6
        by_line = {ln["line"]: b["commits"][ln["commit"]] for ln in b["lines"]}
        assert by_line[1]["summary"] == "first commit" and by_line[1]["author"] == "Ann Author"
        assert by_line[4]["summary"] == "second commit" and len(by_line[4]["short"]) == 8
        assert by_line[6]["uncommitted"] and by_line[6]["summary"] == ""
        part = c.get("/api/git/blame", params={"path": "docs/a.md", "start": 3, "count": 2}).json()
        assert [ln["line"] for ln in part["lines"]] == [3, 4] and part["total"] == 6
        assert c.get("/api/git/blame", params={"path": "docs/a.md", "count": 999999}).status_code == 422
        write(repo / "u.md", "untracked\n")
        assert c.get("/api/git/blame", params={"path": "u.md"}).json()["tracked"] is False
        write(repo / "b.bin", b"\0\0")
        assert c.get("/api/git/blame", params={"path": "b.bin"}).status_code == 400


def test_blame_too_large(repo, monkeypatch):
    for mod in (blame, blob, status):  # blame, the HEAD blob and the status line counts
        monkeypatch.setattr(mod, "CONTENT_MAX", 10)
    with running(repo) as c:
        assert c.get("/api/git/blame", params={"path": "docs/a.md"}).status_code == 413
        assert c.get("/api/git/file", params={"path": "docs/a.md"}).json()["head"]["tooLarge"] is True
