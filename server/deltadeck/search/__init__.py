"""Full-text search: an on-disk, contentless SQLite FTS5 index plus file-name search.

The index holds tokens only, never the text: the files are already on disk, so snippets and
highlights are made at query time by reading the few files returned (a .docx through its cached
markdown conversion). It lives in <data_dir>/search/<root key>.sqlite3 and survives restarts:
on start only files whose (size, mtime) changed are read again. Totals are capped (files and
bytes); over a cap the files that get indexed are chosen deterministically (`selection_key`).
Code files also leave their identifiers (deltadeck.fs.names) in the `words` / `uses` / `file_words`
tables, for editor completion (`complete`).

Where the database goes (`SearchIndex(index_dir=...)`): the data dir unless it overlaps the root
(the caller passes None then), else - or when that file is unusable or held by another viewer
process - a private temporary file in the OS temp dir, deleted on stop(). Only when the temp dir
itself lies inside the browsed folder (read-only mode never writes there) is the index in memory.
"""

from .constants import CONTENTLESS_DELETE, MAX_COMPLETE, MAX_FILES, TOKENIZE
from .index import SearchIndex
from .query import match_lines, needles_for
from .selection import plan_selection, selection_key
from .storage import index_file, prune_indexes

__all__ = [
    "CONTENTLESS_DELETE",
    "MAX_COMPLETE",
    "MAX_FILES",
    "TOKENIZE",
    "SearchIndex",
    "index_file",
    "match_lines",
    "needles_for",
    "plan_selection",
    "prune_indexes",
    "selection_key",
]
