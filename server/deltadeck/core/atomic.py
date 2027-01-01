"""Atomic JSON files: written to a fresh temp file beside the target, fsynced, then os.replace'd, so a
reader sees the old file or the new one, never half of one."""

from __future__ import annotations

import contextlib
import json
import os
import secrets

PRIVATE_FILE_MODE = 0o600
PRIVATE_DIR_MODE = 0o700
# a fresh temp file, never opened through a symlink
_PRIVATE_FLAGS = os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW


def write_json_atomic(path: str, data, *, private: bool = False) -> None:
    """Write data as JSON (UTF-8, non-ASCII kept) to path atomically; the temp file never outlives a
    failure. private: the directory is created 0700 if missing and the file is created 0600 with
    O_EXCL|O_NOFOLLOW; otherwise the directory must exist and the file gets the default mode."""
    if private:
        os.makedirs(os.path.dirname(path), mode=PRIVATE_DIR_MODE, exist_ok=True)
    tmp = f"{path}.tmp-{secrets.token_hex(4)}"
    try:
        target = os.open(tmp, _PRIVATE_FLAGS, PRIVATE_FILE_MODE) if private else tmp
        with open(target, "w", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False)
            f.flush()
            os.fsync(f.fileno())
        os.replace(tmp, path)
    except BaseException:
        with contextlib.suppress(OSError):
            os.unlink(tmp)
        raise


def read_json_dict(path: str) -> dict | None:
    """The JSON object stored at path, or None if it is missing, unreadable, malformed or not an object."""
    try:
        with open(path, encoding="utf-8") as f:
            data = json.load(f)
        return data if isinstance(data, dict) else None
    except (OSError, ValueError):
        return None
