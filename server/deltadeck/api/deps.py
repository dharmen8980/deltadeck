"""Per-request checks shared by route handlers."""

from __future__ import annotations

from fastapi import Request

from ..core.errors import HttpError
from .security import same_site_request


def require_same_site(request: Request, refusal: str) -> None:
    """Routes with a cost (a headless Chrome, git processes) refuse cross-site triggers, e.g. an
    <img> on some web page pointing here: HttpError 403 `refusal`, answered by the app's handler
    with no extra headers."""
    if not same_site_request(request):
        raise HttpError(403, refusal)
