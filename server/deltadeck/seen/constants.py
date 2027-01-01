"""Limits of the changes history. Text sizes are counted in UTF-16 code units, like the UI
(JavaScript string length)."""

from __future__ import annotations

from ..core.units import MB
from ..readers import CONTENT_MAX

SNAPSHOT_MAX_CHARS = CONTENT_MAX  # /api/content serves at most this, so a fetched text always fits
SNAPSHOTS_TOTAL_CHARS = 64 * MB
SNAPSHOTS_MAX = 1000
SEEN_MAX_PER_ROOT = 20000
SHA256_HEX = r"^[0-9a-f]{64}$"
RETRY_AFTER_FAILURE_S = 30  # SeenDB.available() tries to open the database again after this
