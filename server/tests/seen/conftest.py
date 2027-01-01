"""Fixtures for the changes-history tests: two folders and a folder-switching client open on the first."""

import pytest
from helpers.fs import write
from helpers.roots import canon, outer


@pytest.fixture
def two(tmp_path):
    a, b = tmp_path / "alpha", tmp_path / "beta"
    write(a / "a.md", "alpha\n")
    write(a / "docs/x.md", "x\n")
    write(a / "docs/sub/y.md", "y\n")
    write(a / ".env", "SECRET=1\n")
    write(b / "b.md", "beta\n")
    return a, b


@pytest.fixture
def c(tmp_path, two):
    a, _ = two
    with outer(a, tmp_path / "data") as client:
        client.root = canon(a)
        yield client
