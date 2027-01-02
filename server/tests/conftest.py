"""Fixtures for every server test. Shared helper functions live in the helpers package."""

import pytest


@pytest.fixture(autouse=True)
def _settle_in_the_answer(monkeypatch):
    """A hide or show answers once the tree has followed (unless a test turns this off): tests then
    read the tree right after the update. The server waits only briefly (hiding/limits.py SETTLE_WAIT_S,
    which hiding/settle.py reads as limits.SETTLE_WAIT_S at call time)."""
    monkeypatch.setattr("deltadeck.hiding.limits.SETTLE_WAIT_S", 30.0)


@pytest.fixture(autouse=True)
def _search_index_in_tmp(tmp_path, monkeypatch):
    """Apps made with the default data dir (the repo's .data, which a real viewer may be using)
    keep their search index under tmp_path instead."""
    from deltadeck.api import services as services_mod
    from deltadeck.config import DEFAULT_DATA_DIR
    from deltadeck.fs.pathnames import canonical_path

    real = services_mod.search_index_dir
    default = canonical_path(DEFAULT_DATA_DIR)

    def redirected(settings):
        d = real(settings)
        return str(tmp_path / "default-data" / "search") if d is not None and settings.data_dir == default else d

    monkeypatch.setattr(services_mod, "search_index_dir", redirected)


@pytest.fixture
def root(tmp_path):
    r = tmp_path / "root"
    r.mkdir()
    return r


@pytest.fixture
def data_dir(tmp_path):
    return tmp_path / "data"
