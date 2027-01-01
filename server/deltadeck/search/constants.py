"""Search limits, intervals and the index's schema identity (deltadeck.search)."""

from __future__ import annotations

import sqlite3

from ..config.defaults import DEFAULT_SEARCH_MAX_FILES, DEFAULT_SEARCH_MAX_TOTAL_MB
from ..core.units import MB

INDEXED_KINDS = {"markdown", "mermaid", "code", "json", "csv", "text", "docx"}
MAX_FILES = 50
MAX_NAMES = 20
MAX_LINES = 5
MAX_COMPLETE = 50
COMPLETE_SCAN = 20000  # uses rows read per completion query at most (a 1-2 letter prefix)
LINE_CHARS = 300

SCHEMA_VERSION = "5"  # 5: names for editor completion (words/uses/file_words)
TOKENIZE = "unicode61 remove_diacritics 2"
# files indexed in all, and the bytes of those files in all (a .docx counts its file size)
DEFAULT_MAX_FILES, DEFAULT_MAX_TOTAL_MB = DEFAULT_SEARCH_MAX_FILES, DEFAULT_SEARCH_MAX_TOTAL_MB
CACHE_KIB = 8 * 1024  # SQLite page cache of the index connection
BATCH_FILES = 500  # build: commit after this many files or BATCH_BYTES of text
BATCH_BYTES = 4 * MB  # (the WAL cannot be checkpointed inside a batch: keeps it small)
SNIPPET_BUDGET = 2.0  # s per query for .docx conversions (cache misses) to make snippets
TOMBSTONE_REBUILD_MIN = 5000  # old SQLite (no contentless_delete): rebuild when this many dead rows
# and more dead rows than live ones, or when the dead rows' files add up to this many bytes and more
# than the live ones (one large file saved over and over)
TOMBSTONE_REBUILD_BYTES = 64 * MB
REPLAN_INTERVAL = 5.0  # s: a cap is in force and a change may alter the choice: re-plan in the
# background at most this often (a full pass over every file), never in the change handler
RETRY_INTERVAL = 60.0  # s: after a failed write (disk full, locked) try again on a change this often
# Which files are indexed first when a cap is reached: documents, then text, code, data.
KIND_RANK = {"markdown": 0, "mermaid": 0, "docx": 0, "text": 1, "code": 2, "json": 3, "csv": 3}
# SQLite 3.43+: a contentless table can delete rows. Older: rows are only unlinked (tombstones).
CONTENTLESS_DELETE = sqlite3.sqlite_version_info >= (3, 43, 0)

TEMP_PREFIX = "deltadeck-search-"  # <temp dir>/deltadeck-search-XXXX/index.sqlite3 (+ .lock): the fallback index
TEMP_SWEEP_AGE = 60.0  # s: a temporary index dir this old whose .lock nobody holds is a leftover
