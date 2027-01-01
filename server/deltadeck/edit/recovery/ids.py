"""Ids of history versions and trash items, and the error every recovery operation raises."""

from __future__ import annotations

import re
import secrets
import time

from ...core.errors import HttpError

ID_RE = re.compile(r"^[0-9]{20}-[0-9a-f]{8}$")


class RecoveryError(HttpError):
    pass


def new_id() -> str:
    return f"{time.time_ns():020d}-{secrets.token_hex(4)}"


def check_id(value: str | None) -> str:
    if not isinstance(value, str) or not ID_RE.match(value):
        raise RecoveryError(400, "invalid id")
    return value
