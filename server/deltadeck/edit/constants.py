"""Editing limits and the characters names may not hold."""

from __future__ import annotations

from ..core.units import MB

MAX_NAME_BYTES = 255  # one file or folder name in UTF-8 (web: lib/edit/constants.ts MAX_NAME_BYTES)
MAX_UPLOAD_EXT_BYTES = 32  # shortening an upload name keeps an extension up to this long
MAX_SUFFIX = 999  # an upload named like an existing file becomes name-1.ext ... name-999.ext
TMP_NAME_TRIES = 16  # random temporary names tried before a write gives up
HISTORY_TEXT_MAX = 2 * MB  # bytes of a history version GET /api/edit/history/content returns
# Shown converted (deltadeck.docx): writing text into one would destroy the document.
VIEW_ONLY_EXT = frozenset({"docx"})

# bidi overrides / zero-width characters that can disguise a name
DISGUISE = set("\u200b\u200c\u200d\u200e\u200f\u202a\u202b\u202c\u202d\u202e"
               "\u2066\u2067\u2068\u2069\ufeff")
UNSAFE_UPLOAD = set('<>:"|?*')
