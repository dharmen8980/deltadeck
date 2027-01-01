"""Fixtures for the search index tests."""

import pytest


@pytest.fixture
def idir(tmp_path):
    return tmp_path / "data" / "search"
