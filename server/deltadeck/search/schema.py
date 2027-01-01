"""The search index database (deltadeck.search): the file it lives in, the connection's pragmas, the
tables, and the check that a database left by an earlier run is ours and current."""

from __future__ import annotations

import contextlib
import os
import sqlite3

from ..core.sqlite import use_wal
from .constants import BATCH_BYTES, CACHE_KIB, SCHEMA_VERSION, TOKENIZE
from .storage import DB_SUFFIXES

MEMORY = ":memory:"


class Stale(Exception):
    """The database is unusable (corrupt, foreign, old schema): delete and rebuild."""


def prepare_file(path: str) -> bool:
    """Make sure `path` is a regular file (created 0600 if missing); True when it is empty (fresh),
    after removing any leftover journal that could replay into it."""
    try:
        st = os.lstat(path)
        if not os.path.isfile(path) or os.path.islink(path):
            raise Stale("not a regular file")
        fresh = st.st_size == 0
    except FileNotFoundError:
        fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o600)
        os.close(fd)
        fresh = True
    if fresh:  # an empty file: no leftover journal may replay into it
        for suffix in DB_SUFFIXES[1:]:
            with contextlib.suppress(FileNotFoundError):
                os.unlink(path + suffix)
    return fresh


def configure(db: sqlite3.Connection, path: str) -> None:
    """The index connection's pragmas (WAL and a journal size limit for a file)."""
    db.execute(f"PRAGMA cache_size=-{CACHE_KIB}")
    db.execute("PRAGMA mmap_size=0")
    db.execute("PRAGMA temp_store=FILE")
    if path != MEMORY:
        use_wal(db)
        db.execute(f"PRAGMA journal_size_limit={BATCH_BYTES * 2}")


def info_for(root: str, delete_mode: bool) -> dict[str, str]:
    """The `info` rows that say who built the database: it is reused only when they all match."""
    return {"schema": SCHEMA_VERSION, "tokenize": TOKENIZE, "root": root,
            "mode": "delete" if delete_mode else "tombstone"}


def docs_table(delete_mode: bool) -> str:
    opts = ", contentless_delete=1" if delete_mode else ""
    return f"CREATE VIRTUAL TABLE docs USING fts5(body, content=''{opts}, tokenize='{TOKENIZE}');"


def create(db: sqlite3.Connection, want: dict[str, str], delete_mode: bool) -> None:
    db.executescript(
        "BEGIN;"
        "CREATE TABLE info (key TEXT PRIMARY KEY, value TEXT NOT NULL);"
        "CREATE TABLE files (id INTEGER PRIMARY KEY AUTOINCREMENT, path TEXT NOT NULL UNIQUE,"
        " size INTEGER NOT NULL, mtime_ns INTEGER NOT NULL, ext TEXT NOT NULL);"
        "CREATE TABLE skipped (path TEXT PRIMARY KEY, size INTEGER NOT NULL, mtime_ns INTEGER NOT NULL);"
        + docs_table(delete_mode) +
        # identifiers of code files (deltadeck.fs.names), for editor completion. Each
        # distinct name once (prefix lookups in any case: NOCASE, identifiers are
        # ASCII), its uses keyed by (name, definition or not, file) so definitions
        # are read first, and per file the packed list of its use keys (words.pack) so
        # removing a file seeks its rows instead of keeping a second index
        "CREATE TABLE words (id INTEGER PRIMARY KEY, name TEXT NOT NULL COLLATE NOCASE);"
        "CREATE INDEX words_name ON words(name);"
        "CREATE TABLE uses (word_id INTEGER NOT NULL, def INTEGER NOT NULL, file_id INTEGER NOT NULL,"
        " n INTEGER NOT NULL, PRIMARY KEY (word_id, def, file_id)) WITHOUT ROWID;"
        "CREATE TABLE file_words (file_id INTEGER PRIMARY KEY, ids BLOB NOT NULL);"
        "COMMIT;")
    db.executemany("INSERT INTO info VALUES (?, ?)", list(want.items()) + [("dead", "0"), ("dead_bytes", "0")])


def load(db: sqlite3.Connection, want: dict[str, str]) -> tuple[int, int, list]:
    """An existing database: (dead rows, their bytes, the skipped (path, size, mtime_ns) rows).
    Raises Stale when a table is missing or broken, or `info` does not match `want`."""
    try:
        have = dict(db.execute("SELECT key, value FROM info").fetchall())
        db.execute("SELECT id, path, size, mtime_ns, ext FROM files LIMIT 1").fetchall()
        db.execute("SELECT rowid FROM docs LIMIT 1").fetchall()
        db.execute("SELECT id, name FROM words LIMIT 1").fetchall()
        db.execute("SELECT word_id, def, file_id, n FROM uses LIMIT 1").fetchall()
        db.execute("SELECT file_id, ids FROM file_words LIMIT 1").fetchall()
        failed = db.execute("SELECT path, size, mtime_ns FROM skipped").fetchall()
    except sqlite3.DatabaseError as e:
        raise Stale(str(e)) from None
    if any(have.get(k) != v for k, v in want.items()):
        raise Stale("built by another version or for another folder")
    return int(have.get("dead") or 0), int(have.get("dead_bytes") or 0), failed


def totals(db: sqlite3.Connection) -> tuple[int, int]:
    """(rows, file bytes) indexed."""
    return db.execute("SELECT count(*), coalesce(sum(size), 0) FROM files").fetchone()


def clear(db: sqlite3.Connection) -> None:
    """Old SQLite only: recreate the FTS table (its tombstones go with it) and forget every row."""
    db.executescript(
        "BEGIN; DROP TABLE docs; DELETE FROM files; DELETE FROM words; DELETE FROM uses;"
        "DELETE FROM file_words;"
        + docs_table(False) +
        "UPDATE info SET value = '0' WHERE key IN ('dead', 'dead_bytes'); COMMIT;")
