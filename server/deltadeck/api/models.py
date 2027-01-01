"""Request body bases: unknown fields are ignored (an older or newer client still works) unless a
model says otherwise."""

from __future__ import annotations

from pydantic import BaseModel, ConfigDict, Field

from .limits import CLIENT_ID_MAX


class LenientBody(BaseModel):
    model_config = ConfigDict(extra="ignore")


class ClientBody(LenientBody):
    """A request made for one root (`root`: a mismatch means the folder was switched since) by one
    client tab (`client`, echoed in the SSE event so the tab can skip its own change)."""
    root: str
    client: str | None = Field(None, max_length=CLIENT_ID_MAX)
