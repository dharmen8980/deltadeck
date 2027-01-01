"""JSON bodies of the /api/edit/* requests."""

from __future__ import annotations

from pydantic import ConfigDict, Field

from ..api.models import LenientBody


class _Body(LenientBody):
    model_config = ConfigDict(populate_by_name=True)  # MoveBody/CopyBody also accept "src"


class SaveBody(_Body):
    path: str
    content: str
    base_sha256: str | None = None
    create: bool = False


class PathBody(_Body):
    path: str


class MoveBody(_Body):
    src: str = Field(alias="from")
    to: str
    overwrite: bool = False
    create_parents: bool = False


class CopyBody(_Body):
    src: str = Field(alias="from")
    to: str


class TrashRestoreBody(_Body):
    id: str
    to: str | None = None


class PurgeBody(_Body):
    id: str | None = None
    all: bool = False


class HistoryRestoreBody(_Body):
    path: str
    id: str
