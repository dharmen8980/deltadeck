"""Route registration shortcuts."""

from __future__ import annotations

from fastapi import FastAPI

from .constants import READ_METHODS


def read_route(app: FastAPI, path: str):
    """A GET + HEAD route (the decorator)."""
    return app.api_route(path, methods=list(READ_METHODS))
