"""Opt-in editing: the write guard, the Editor's operations, the recovery store and /api/edit/*."""

from .constants import HISTORY_TEXT_MAX, MAX_SUFFIX, VIEW_ONLY_EXT
from .editor import Editor
from .errors import EditError
from .guard import Loc, WriteGuard

__all__ = ["HISTORY_TEXT_MAX", "MAX_SUFFIX", "VIEW_ONLY_EXT", "EditError", "Editor", "Loc", "WriteGuard"]
