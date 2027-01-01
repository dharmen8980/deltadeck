"""Fixtures for the read-only git view tests: a committed repository."""

import pytest
from helpers.fs import write
from helpers.git import g


@pytest.fixture
def repo(tmp_path):
    r = tmp_path / "repo"
    r.mkdir()
    g(r, "init", "-q", "-b", "main")
    write(r / "docs" / "a.md", "# A\n\none\ntwo\nthree\n")
    write(r / "docs" / "keep.md", "same\n")
    write(r / "top.txt", "top\n")
    write(r / "docs" / ".env", "SECRET=1\n")
    write(r / "docs" / "old.md", "old\n")
    g(r, "add", "-A")
    g(r, "commit", "-q", "-m", "first commit")
    return r
