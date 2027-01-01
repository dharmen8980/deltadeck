"""The error every edit operation raises: an HTTP status, a detail and extra JSON fields."""

from __future__ import annotations

from ..core.errors import HttpError


class EditError(HttpError):
    def __init__(self, status: int, detail: str, **extra):
        super().__init__(status, detail)
        self.extra = extra

    def body(self) -> dict:
        return {"detail": self.detail, **self.extra}
