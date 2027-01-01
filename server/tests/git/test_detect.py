"""Finding git and the repository: not a repo, the off setting, the git setting, an unborn HEAD, and
detection retries after timeouts."""

import itertools
import os
import time

import pytest
from deltadeck.config import settings_from_args
from deltadeck.git import link
from deltadeck.git.exe import find_git
from deltadeck.git.process import GitError
from helpers.fs import write
from helpers.git import GIT, files_of, g
from helpers.server import running, wait_until

pytestmark = pytest.mark.skipif(GIT is None, reason="git (2.32+) not available")


def test_not_a_repo_turns_git_off(root):
    write(root / "a.md", "x\n")
    with running(root) as c:
        assert c.get("/api/config").json()["git_enabled"] is False
        r = c.get("/api/git/status")
        assert r.status_code == 404 and "not enabled" in r.json()["detail"]


def test_git_off_setting(repo):
    with running(repo, git="off") as c:
        assert c.get("/api/config").json()["git_enabled"] is False
        assert c.get("/api/git/blame", params={"path": "docs/a.md"}).status_code == 404
    with running(repo, git="/nonexistent/git") as c:
        assert c.get("/api/config").json()["git_enabled"] is False


def test_find_git_and_setting():
    assert find_git("off") is None
    assert find_git("relative/git") is None
    assert find_git(GIT) == GIT
    assert find_git("", path_env="") is not None or not os.path.exists("/usr/bin/git")
    s = settings_from_args(["--root", "/tmp", "--git", "off"], env={})
    assert s.git == "off"
    assert settings_from_args(["--root", "/tmp"], env={"DELTADECK_GIT": "/x/git"}).git == "/x/git"


def test_unborn_head(tmp_path):
    r = tmp_path / "fresh"
    r.mkdir()
    g(r, "init", "-q")
    write(r / "a.md", "one\ntwo\n")
    g(r, "add", "a.md")
    write(r / "b.md", "b\n")
    with running(r) as c:
        f = files_of(c)
        assert (f["a.md"]["status"], f["a.md"]["added"]) == ("A", 2)
        assert f["b.md"]["status"] == "??"
        assert c.get("/api/git/file", params={"path": "a.md"}).json()["head"] is None
        assert c.get("/api/git/blame", params={"path": "a.md"}).json()["tracked"] is False


def _count_detects(monkeypatch, fail_first: int):
    """Wraps run_git: counts rev-parse (detection) calls; the first `fail_first` time out."""
    real, calls = link.run_git, []

    def fake(exe, args, **kw):
        if "rev-parse" in args and "--show-toplevel" in args:
            calls.append(time.monotonic())
            if len(calls) <= fail_first:
                raise GitError(504, "git took too long")
        return real(exe, args, **kw)

    monkeypatch.setattr(link, "run_git", fake)
    return calls


def test_detection_timeout_is_retried_after_a_backoff(repo, monkeypatch, caplog):
    calls = _count_detects(monkeypatch, fail_first=1)
    monkeypatch.setattr(link, "DETECT_RETRY_S", 0.5)
    with running(repo) as c:
        with caplog.at_level("WARNING", logger="deltadeck"):
            assert c.get("/api/config").json()["git_enabled"] is False
        assert any("timed out" in r.getMessage() and "trying again" in r.getMessage() for r in caplog.records)
        assert c.get("/api/git/status").status_code != 200
        assert c.get("/api/config").json()["git_enabled"] is False  # within the backoff: git not run again
        assert len(calls) == 1
        time.sleep(0.6)
        assert c.get("/api/config").json()["git_enabled"] is True
        assert c.get("/api/git/status").status_code == 200
        assert c.get("/api/config").json()["git_enabled"] is True
        assert len(calls) == 2  # found: cached from then on


def test_detection_keeps_retrying_while_git_times_out(repo, monkeypatch):
    calls = _count_detects(monkeypatch, fail_first=2)
    monkeypatch.setattr(link, "DETECT_RETRY_S", 0.2)
    with running(repo) as c:
        assert c.get("/api/config").json()["git_enabled"] is False
        # poll instead of fixed sleeps: a slow runner stretched the 0.3 s steps past the backoff
        wait_until(lambda: c.get("/api/config").json()["git_enabled"] is True, timeout=10)
        assert len(calls) == 3
        assert all(b - a >= 0.2 * 0.9 for a, b in itertools.pairwise(calls))  # each retry waited the backoff


def test_detection_other_failures_are_cached(tmp_path, monkeypatch):
    calls = _count_detects(monkeypatch, fail_first=0)
    monkeypatch.setattr(link, "DETECT_RETRY_S", 0.0)
    plain = tmp_path / "plain"
    write(plain / "a.md", "# a\n")
    with running(plain) as c:
        assert c.get("/api/config").json()["git_enabled"] is False
        assert c.get("/api/config").json()["git_enabled"] is False
        assert len(calls) == 1  # not a repo: answered once
