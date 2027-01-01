"""Fixtures for the folder-switching tests."""

import pytest
from helpers.fs import write


@pytest.fixture
def two(tmp_path):
    a, b = tmp_path / "alpha", tmp_path / "beta"
    write(a / "a.md", "zqalphaword\n")
    write(b / "b.md", "zqbetaword\n")
    return a, b
