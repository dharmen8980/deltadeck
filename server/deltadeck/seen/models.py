"""JSON bodies of the /api/seen* requests and the size limit RootGate applies to them."""

from __future__ import annotations

from pydantic import Field

from ..api.limits import SEEN_JSON_HEADROOM, json_budget
from ..api.models import ClientBody, LenientBody
from .constants import SEEN_MAX_PER_ROOT, SHA256_HEX, SNAPSHOT_MAX_CHARS

SEEN_JSON_MAX = json_budget(SNAPSHOT_MAX_CHARS, SEEN_JSON_HEADROOM)  # RootGate's limit below /api/seen


class GetBody(ClientBody):
    paths: list[str] = Field(max_length=SEEN_MAX_PER_ROOT)


class CommitBody(ClientBody):
    path: str
    mtime: float = Field(allow_inf_nan=False)
    size: int = Field(ge=0)
    text: str | None = None  # absent: leave the snapshot alone (see model_fields_set)
    # instead of `text` (page unload, body over the keepalive cap): the server reads the file
    # and stores it only if it still hashes to this; otherwise the snapshot is dropped
    text_sha256: str | None = Field(None, alias="textSha256", pattern=SHA256_HEX)


class ForgetBody(ClientBody):
    paths: list[str] = Field(max_length=SEEN_MAX_PER_ROOT)


class MarkEntry(LenientBody):
    path: str
    mtime: float = Field(allow_inf_nan=False)
    size: int = Field(ge=0)


class MarkBody(ClientBody):
    entries: list[MarkEntry] = Field(max_length=SEEN_MAX_PER_ROOT)


class RenameBody(ClientBody):
    from_: str = Field(alias="from")
    to: str
