"""Fixtures for the document reader tests (.docx, PDF export, tables)."""

import pytest
from deltadeck import docx as docxmod


@pytest.fixture
def fresh_docx_cache():
    """An empty .docx conversion cache before and after the test (the .docx test modules use it)."""
    docxmod.cache_clear()
    yield
    docxmod.cache_clear()
