"""SQLite connection setup shared by the search index and the seen store."""

from __future__ import annotations

import contextlib
import sqlite3

SQLITE_BUSY_TIMEOUT_S = 5.0  # how long a statement waits for another connection's lock
WAL_PRAGMAS = ("PRAGMA journal_mode=WAL", "PRAGMA synchronous=NORMAL")


def open_db(path: str, *, check_same_thread: bool = False) -> sqlite3.Connection:
    """A connection in autocommit mode (transactions are explicit) with the shared busy timeout."""
    return sqlite3.connect(path, timeout=SQLITE_BUSY_TIMEOUT_S, check_same_thread=check_same_thread,
                           isolation_level=None)


def use_wal(db: sqlite3.Connection) -> None:
    """Write-ahead log with NORMAL sync: readers never block the writer; a crash loses at most the
    last transactions, never the database."""
    for pragma in WAL_PRAGMAS:
        db.execute(pragma)


@contextlib.contextmanager
def transaction(db: sqlite3.Connection):
    """BEGIN IMMEDIATE ... COMMIT; rolled back (best effort) when the body raises."""
    db.execute("BEGIN IMMEDIATE")
    try:
        yield
    except BaseException:
        with contextlib.suppress(sqlite3.Error):
            db.execute("ROLLBACK")
        raise
    db.execute("COMMIT")


def is_disk_full(e: BaseException) -> bool:
    """SQLITE_FULL (database or disk full), as sqlite3 reports it."""
    return isinstance(e, sqlite3.OperationalError) and "full" in str(e).lower()
