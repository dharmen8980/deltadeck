"""Real git repositories for the tests: the git the viewer would use, a sandboxed `git` runner, and
the status a running app reports."""

import os
import subprocess

import pytest
from deltadeck import git as gitmod

GIT = gitmod.find_git("")
needs_git = pytest.mark.skipif(GIT is None, reason="git (2.32+) not available")


def g(repo, *args, env=None):
    """Run git in `repo` with no user or system config and a fixed author."""
    e = {"PATH": "/usr/bin:/bin", "HOME": str(repo), "GIT_CONFIG_NOSYSTEM": "1", "GIT_CONFIG_GLOBAL": os.devnull,
         "GIT_AUTHOR_NAME": "Ann Author", "GIT_AUTHOR_EMAIL": "ann@example.com",
         "GIT_COMMITTER_NAME": "Ann Author", "GIT_COMMITTER_EMAIL": "ann@example.com", **(env or {})}
    return subprocess.run([GIT, *args], cwd=repo, env=e, check=True, capture_output=True).stdout.decode()


def files_of(c):
    """{path: entry} of /api/git/status for a running client."""
    res = c.get("/api/git/status")
    assert res.status_code == 200, res.text
    return {f["path"]: f for f in res.json()["files"]}
