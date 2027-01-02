"""The remembered root and recent folders: <data dir>/state.json."""

from __future__ import annotations

import os

from ..core.atomic import read_json_dict, write_json_atomic
from ..core.layout import STATE_FILE
from .defaults import RECENT_MAX


def _state_path(data_dir: str) -> str:
    return os.path.join(data_dir, STATE_FILE)


def load_state(data_dir: str) -> dict:
    """{"last_root": str|None, "recent": [str]} from <data_dir>/state.json; anything malformed
    reads as empty (the file only holds conveniences, never permissions beyond 'recent')."""
    raw = read_json_dict(_state_path(data_dir)) or {}
    last = raw.get("last_root")
    recent = [p for p in raw.get("recent") or [] if isinstance(p, str) and os.path.isabs(p)]
    return {"last_root": last if isinstance(last, str) and os.path.isabs(last) else None,
            "recent": list(dict.fromkeys(recent))[:RECENT_MAX]}


def save_state(data_dir: str, state: dict) -> None:
    """Atomic write (tmp + os.replace), mode 0600, data dir 0700."""
    data = {"last_root": state.get("last_root"), "recent": list(state.get("recent") or [])[:RECENT_MAX]}
    write_json_atomic(_state_path(data_dir), data, private=True)
