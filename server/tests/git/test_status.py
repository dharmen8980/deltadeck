"""/api/git/status: counts and kinds, denied and ignored paths, subfolder roots; untrusted repo
config never runs, partial clones never fetch, nothing is written; cross-site requests, timeouts
and output limits."""

import os
import re
import time

import pytest
from deltadeck.git import link
from deltadeck.git import repo as repomod
from deltadeck.git.constants import ATTR_SOURCE_VERSION, STATUS_TIMEOUT
from deltadeck.git.exe import base_env, version_of
from deltadeck.git.process import GitError, run_git
from helpers.fs import snapshot_fs, write
from helpers.git import GIT, files_of, g
from helpers.server import running

pytestmark = pytest.mark.skipif(GIT is None, reason="git (2.32+) not available")


def test_status_counts_and_kinds(repo):
    write(repo / "docs" / "a.md", "# A\n\none\nTWO\nthree\nfour\n")
    write(repo / "docs" / "new.md", "n1\nn2\n")
    (repo / "docs" / "old.md").unlink()
    g(repo, "mv", "top.txt", "docs/moved.txt")
    with running(repo) as c:
        cfg = c.get("/api/config").json()
        assert cfg["git_enabled"] is True
        body = c.get("/api/git/status").json()
        assert body["branch"] == "main" and len(body["head"]) == 12
        f = {x["path"]: x for x in body["files"]}
        assert set(f) == {"docs/a.md", "docs/new.md", "docs/old.md", "docs/moved.txt"}
        assert (f["docs/a.md"]["status"], f["docs/a.md"]["added"], f["docs/a.md"]["removed"]) == ("M", 2, 1)
        assert (f["docs/new.md"]["status"], f["docs/new.md"]["added"], f["docs/new.md"]["removed"]) == ("??", 2, 0)
        assert (f["docs/old.md"]["status"], f["docs/old.md"]["removed"], f["docs/old.md"]["mtime"]) == ("D", 1, None)
        assert f["docs/moved.txt"]["status"] == "R" and f["docs/moved.txt"]["origPath"] == "top.txt"
        assert f["docs/a.md"]["kind"] == "markdown"
        assert c.get("/api/git/status").headers["cache-control"] == "no-store"


def test_status_hides_denied_and_ignored(repo):
    write(repo / "docs" / ".env", "SECRET=2\n")  # modified, but denied
    write(repo / ".env.local", "x\n")  # untracked, denied
    write(repo / "node_modules" / "m.js", "x\n")  # ignored folder
    with running(repo) as c:
        assert files_of(c) == {}
    with running(repo, ignore=["docs"]) as c:
        write(repo / "docs" / "a.md", "changed\n")
        assert "docs/a.md" not in files_of(c)


def test_subfolder_root(repo):
    write(repo / "docs" / "a.md", "changed\n")
    write(repo / "elsewhere.md", "outside\n")
    g(repo, "mv", "top.txt", "docs/in.txt")  # renamed in from outside the root
    with running(repo / "docs") as c:
        body = c.get("/api/git/status").json()
        assert body["prefix"] == "docs/"
        f = {x["path"]: x for x in body["files"]}
        assert set(f) == {"a.md", "in.txt"}
        assert f["in.txt"]["status"] == "A" and f["in.txt"]["origPath"] is None and f["in.txt"]["added"] == 1
        head = c.get("/api/git/file", params={"path": "a.md"}).json()
        assert head["head"]["text"] == "# A\n\none\ntwo\nthree\n" and head["status"] == "M"
        assert c.get("/api/git/file", params={"path": "in.txt"}).json()["head"] is None  # HEAD side not shown
        assert c.get("/api/git/file", params={"path": "../top.txt"}).status_code == 403
        bl = c.get("/api/git/blame", params={"path": "keep.md"}).json()
        assert bl["tracked"] and bl["lines"][0]["text"] == "same"


@pytest.mark.parametrize("kind", ["fsmonitor", "external", "textconv", "filter", "process", "hooks", "pager"])
def test_malicious_config_does_not_run(repo, tmp_path, kind):
    marker = tmp_path / f"pwned-{kind}"
    script = tmp_path / "evil.sh"
    script.write_text(f"#!/bin/sh\ntouch '{marker}'\ncat\n")
    script.chmod(0o755)
    cfg = {
        "fsmonitor": [("core.fsmonitor", str(script))],
        "external": [("diff.external", str(script))],
        "textconv": [("diff.evil.textconv", str(script))],
        "filter": [("filter.evil.clean", str(script)), ("filter.evil.smudge", str(script)),
                   ("filter.evil.required", "true")],
        "process": [("filter.evil.process", str(script)), ("filter.evil.required", "true")],
        "hooks": [("core.hooksPath", str(tmp_path))],
        "pager": [("core.pager", str(script)), ("pager.status", str(script)), ("pager.blame", str(script))],
    }[kind]
    for k, v in cfg:
        g(repo, "config", k, v)
    write(repo / ".gitattributes", "*.md diff=evil filter=evil\n")
    for hook in ("post-index-change", "reference-transaction", "pre-auto-gc"):
        (tmp_path / hook).write_text(script.read_text())
        (tmp_path / hook).chmod(0o755)
    write(repo / "docs" / "a.md", "# A\n\nchanged\n")
    write(repo / "docs" / "fresh.md", "fresh\n")
    with running(repo) as c:
        assert files_of(c)["docs/a.md"]["status"] == "M"
        assert c.get("/api/git/file", params={"path": "docs/a.md"}).json()["head"]["text"].startswith("# A")
        assert c.get("/api/git/blame", params={"path": "docs/a.md"}).json()["tracked"]
    assert not marker.exists()


@pytest.mark.parametrize("case", ["default", "no-lazy-fetch-env", "old-git"])
def test_partial_clone_never_fetches(repo, tmp_path, monkeypatch, case):
    """A promisor remote with an ext:: URL and a missing blob: reading that blob must not fetch it."""
    marker = tmp_path / "pwned-fetch"
    write(repo / "docs" / "lazy.md", "lazy\n")
    g(repo, "add", "-A")
    g(repo, "commit", "-q", "-m", "lazy")
    oid = g(repo, "rev-parse", "HEAD:docs/lazy.md").strip()
    os.remove(repo / ".git" / "objects" / oid[:2] / oid[2:])
    for k, v in [("extensions.partialClone", "origin"), ("remote.origin.promisor", "true"),
                 ("protocol.ext.allow", "always"), ("protocol.file.allow", "always"),
                 ("remote.origin.url", f"ext::sh -c touch% {marker}")]:
        g(repo, "config", k, v)
    write(repo / "docs" / "lazy.md", "changed\n")
    if case == "no-lazy-fetch-env":
        # as git before 2.45, which ignores GIT_NO_LAZY_FETCH: the protocol overrides must hold
        def no_lazy_fetch_env(exe=None):
            return {k: v for k, v in base_env(exe).items() if k != "GIT_NO_LAZY_FETCH"}

        for mod in (repomod, link):  # the repository's calls and the detection
            monkeypatch.setattr(mod, "base_env", no_lazy_fetch_env)
    if case == "old-git":
        monkeypatch.setattr(repomod, "version_of", lambda exe: (2, 44))
    with running(repo) as c:
        res = c.get("/api/git/file", params={"path": "docs/lazy.md"})
        c.get("/api/git/blame", params={"path": "docs/lazy.md"})
        st = c.get("/api/git/status")
        if case == "old-git":
            assert res.status_code == 503 and st.status_code == 503  # partial clones need 2.45+
    assert not marker.exists()


def test_worktree_attributes_assign_no_filter(repo, tmp_path, monkeypatch):
    """Attributes come from the empty tree: a driver missed by the config listing (e.g. added
    between the listing and the call) still never runs from a .gitattributes in the work tree."""
    if version_of(GIT) < ATTR_SOURCE_VERSION:
        pytest.skip("GIT_ATTR_SOURCE needs git 2.40+")
    marker = tmp_path / "pwned-attr"
    script = tmp_path / "evil.sh"
    script.write_text(f"#!/bin/sh\ntouch '{marker}'\ncat\n")
    script.chmod(0o755)
    g(repo, "config", "filter.evil.clean", str(script))
    write(repo / ".gitattributes", "*.md filter=evil\n")
    write(repo / "docs" / "a.md", "# A\n\nchanged\n")
    monkeypatch.setattr(repomod, "FILTER_KEY", re.compile(r"(?!)"))  # no driver is blanked
    with running(repo) as c:
        assert files_of(c)["docs/a.md"]["status"] == "M"
        assert c.get("/api/git/blame", params={"path": "docs/a.md"}).json()["tracked"]
    assert not marker.exists()


def test_never_writes_inside_the_repo(repo):
    write(repo / "docs" / "a.md", "changed\n")
    write(repo / "docs" / "fresh.md", "x\n")
    time.sleep(1.1)  # past racy-git granularity: a status that refreshed the index would rewrite it
    before = snapshot_fs(repo)
    with running(repo) as c:
        files_of(c)
        c.get("/api/git/file", params={"path": "docs/a.md"})
        c.get("/api/git/blame", params={"path": "docs/a.md"})
    assert snapshot_fs(repo) == before


def test_root_inside_dot_git(repo):
    with running(repo / ".git") as c:
        assert c.get("/api/config").json()["git_enabled"] is False


def test_cross_site_and_methods(repo):
    with running(repo) as c:
        assert c.get("/api/git/status", headers={"Sec-Fetch-Site": "cross-site"}).status_code == 403
        assert c.get("/api/git/status", headers={"Origin": "http://evil.example"}).status_code == 403
        assert c.get("/api/git/status", headers={"Host": "evil.example"}).status_code == 400
        assert c.post("/api/git/status").status_code == 405


def test_timeout_kills_git(repo, tmp_path):
    slow = tmp_path / "slowgit"
    slow.write_text("#!/bin/sh\nsleep 30\n")
    slow.chmod(0o755)
    t = time.monotonic()
    with pytest.raises(GitError) as e:
        run_git(str(slow), ["status"], cwd=str(repo), env={"PATH": "/usr/bin:/bin"}, timeout=0.5)
    assert e.value.status == 504 and time.monotonic() - t < 5


def test_output_limit(repo):
    with pytest.raises(GitError) as e:
        run_git(GIT, ["cat-file", "-p", "HEAD"], cwd=str(repo), env={"PATH": "/usr/bin:/bin"}, limit=10)
    assert e.value.status == 413


def test_status_timeout_is_an_error_not_a_crash(repo, monkeypatch):
    """A status query that hits its timeout answers 504. The timeout is simulated: a real git racing
    a tiny STATUS_TIMEOUT sometimes finished first on fast machines (flaky in CI)."""
    real, seen = repomod.run_git, []

    def fake(exe, args, **kw):
        if "status" in args:
            seen.append(kw.get("timeout"))
            raise GitError(504, "git took too long")
        return real(exe, args, **kw)

    monkeypatch.setattr(repomod, "run_git", fake)
    with running(repo) as c:
        assert c.get("/api/git/status").status_code == 504
    assert seen and all(t == STATUS_TIMEOUT for t in seen)
