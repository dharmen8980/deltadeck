"""Route registration shortcuts."""

from __future__ import annotations

from fastapi import FastAPI

from .. import __version__
from .constants import NO_TELEMETRY, READ_METHODS


def read_route(app: FastAPI, path: str):
    """A GET + HEAD route (the decorator)."""
    return app.api_route(path, methods=list(READ_METHODS))


def new_app(**kw) -> FastAPI:
    """A DeltaDeck FastAPI app: no /docs, /redoc or /openapi.json (they answer 404) and no telemetry.
    Used for a root's app (create_app) and the RootSwitcher's control app."""
    return FastAPI(title="DeltaDeck", version=__version__, docs_url=None, redoc_url=None, openapi_url=None,
                   telemetry=NO_TELEMETRY, **kw)
