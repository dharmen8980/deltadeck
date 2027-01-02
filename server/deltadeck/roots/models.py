"""Request bodies of the /api/roots routes."""

from __future__ import annotations

from ..api.models import LenientBody


class PathBody(LenientBody):
    path: str
