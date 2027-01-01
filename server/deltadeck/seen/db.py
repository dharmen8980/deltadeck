"""History for "Changed since you last looked": seen records and text snapshots in
<data_dir>/seen.sqlite3, namespaced by the canonical root path.

The UI does all the diffing; this module only stores what the UI last showed (a commit may name
that text by its SHA-256 instead: the file is then read and kept only if it matches). It never writes
inside a browsed folder: callers must not use it when the data dir overlaps the root
(`seen_disabled_reason`). Limits and pruning mirror the former browser-side store: snapshots
(all roots together) drop oldest first beyond SNAPSHOTS_MAX copies or SNAPSHOTS_TOTAL_CHARS,
seen records beyond SEEN_MAX_PER_ROOT per root; when the disk is full, older snapshots go and
the seen record is kept without its text."""

from __future__ import annotations

import logging
import os
import sqlite3
import threading
import time

from ..core.layout import SEEN_FILE
from ..core.sqlite import is_disk_full, open_db, transaction, use_wal
from .constants import (
    RETRY_AFTER_FAILURE_S,
    SEEN_MAX_PER_ROOT,
    SNAPSHOT_MAX_CHARS,
    SNAPSHOTS_MAX,
    SNAPSHOTS_TOTAL_CHARS,
)

log = logging.getLogger("deltadeck")

SCHEMA = """
CREATE TABLE IF NOT EXISTS seen (
    root TEXT NOT NULL, path TEXT NOT NULL, mtime REAL NOT NULL, size INTEGER NOT NULL,
    viewed_at REAL NOT NULL, PRIMARY KEY (root, path));
CREATE INDEX IF NOT EXISTS seen_root_viewed ON seen (root, viewed_at);
CREATE TABLE IF NOT EXISTS snaps (
    root TEXT NOT NULL, path TEXT NOT NULL, mtime REAL NOT NULL, size INTEGER NOT NULL,
    viewed_at REAL NOT NULL, chars INTEGER NOT NULL, text TEXT NOT NULL, PRIMARY KEY (root, path));
CREATE INDEX IF NOT EXISTS snaps_viewed ON snaps (viewed_at);
CREATE TABLE IF NOT EXISTS roots (root TEXT PRIMARY KEY, since REAL NOT NULL);
"""

UNSET = object()  # commit(text=UNSET): leave the snapshot alone


def utf16_len(text: str) -> int:
    return len(text.encode("utf-16-le", "surrogatepass")) // 2


def _rec(root: str, path: str, mtime: float, size: int, viewed_at: float) -> dict:
    return {"root": root, "path": path, "mtime": mtime, "size": size, "viewedAt": viewed_at}


class SeenDB:
    """One SQLite file shared by every root (and every viewer process using this data dir).
    Thread-safe (one connection behind a lock); callers run methods in a worker thread."""

    def __init__(self, data_dir: str, *, snapshot_max_chars: int = SNAPSHOT_MAX_CHARS,
                 snapshots_total_chars: int = SNAPSHOTS_TOTAL_CHARS, snapshots_max: int = SNAPSHOTS_MAX,
                 seen_max_per_root: int = SEEN_MAX_PER_ROOT):
        self.data_dir = data_dir
        self.path = os.path.join(data_dir, SEEN_FILE)
        self.snapshot_max_chars = snapshot_max_chars
        self.snapshots_total_chars = snapshots_total_chars
        self.snapshots_max = snapshots_max
        self.seen_max_per_root = seen_max_per_root
        self._lock = threading.Lock()
        self._db: sqlite3.Connection | None = None
        self._failed_at = 0.0

    # -- connection ------------------------------------------------------------------------------

    def _conn(self) -> sqlite3.Connection:
        if self._db is not None:
            return self._db
        os.makedirs(self.data_dir, mode=0o700, exist_ok=True)
        if not os.path.exists(self.path):  # create it 0600 (and never through a symlink)
            fd = os.open(self.path, os.O_WRONLY | os.O_CREAT | os.O_NOFOLLOW, 0o600)
            os.close(fd)
        db = open_db(self.path)
        try:
            use_wal(db)
            db.executescript(SCHEMA)
        except BaseException:
            db.close()
            raise
        self._db = db
        return db

    def available(self) -> bool:
        """Opens the database (creating it) if needed. A failure is retried after RETRY_AFTER_FAILURE_S (30 s)."""
        with self._lock:
            if self._db is not None:
                return True
            if self._failed_at and time.monotonic() - self._failed_at < RETRY_AFTER_FAILURE_S:
                return False
            try:
                self._conn()
                return True
            except (OSError, sqlite3.Error) as e:
                self._failed_at = time.monotonic()
                log.warning("changes history unavailable (%s): %s", self.path, e)
                return False

    def close(self) -> None:
        with self._lock:
            if self._db is not None:
                self._db.close()
                self._db = None

    # -- reads -----------------------------------------------------------------------------------

    def load(self, root: str) -> list[dict]:
        with self._lock:
            rows = self._conn().execute(
                "SELECT path, mtime, size, viewed_at FROM seen WHERE root = ?", (root,)).fetchall()
        return [_rec(root, *r) for r in rows]

    def since(self, root: str) -> float:
        """When the history of `root` started (ms since the epoch; set on the first call, reset by
        clear). A file never viewed counts as new when it was modified after this."""
        with self._lock:
            db = self._conn()
            db.execute("INSERT OR IGNORE INTO roots VALUES (?, ?)", (root, time.time() * 1000))
            (since,) = db.execute("SELECT since FROM roots WHERE root = ?", (root,)).fetchone()
        return since

    def get(self, root: str, paths: list[str]) -> list[dict]:
        out = []
        with self._lock:
            db = self._conn()
            for p in dict.fromkeys(paths):
                r = db.execute("SELECT mtime, size, viewed_at FROM seen WHERE root = ? AND path = ?",
                               (root, p)).fetchone()
                if r is not None:
                    out.append(_rec(root, p, *r))
        return out

    def snapshot(self, root: str, path: str) -> dict | None:
        with self._lock:
            r = self._conn().execute(
                "SELECT mtime, size, viewed_at, text FROM snaps WHERE root = ? AND path = ?",
                (root, path)).fetchone()
        if r is None:
            return None
        return {"path": path, "mtime": r[0], "size": r[1], "viewedAt": r[2], "text": r[3]}

    # -- writes ----------------------------------------------------------------------------------

    def _write_commit(self, db, root: str, path: str, mtime: float, size: int, text, now: float) -> None:
        with transaction(db):
            db.execute("INSERT OR REPLACE INTO seen VALUES (?, ?, ?, ?, ?)", (root, path, mtime, size, now))
            if isinstance(text, str) and (n := utf16_len(text)) <= self.snapshot_max_chars:
                db.execute("INSERT OR REPLACE INTO snaps VALUES (?, ?, ?, ?, ?, ?, ?)",
                           (root, path, mtime, size, now, n, text))
            elif text is not UNSET:  # null, or too long: no text for this version
                db.execute("DELETE FROM snaps WHERE root = ? AND path = ?", (root, path))

    def commit(self, root: str, path: str, mtime: float, size: int, text=UNSET) -> dict:
        """Record `path` at (mtime, size) as viewed now. text: str = snapshot it; None = drop a
        stale snapshot; UNSET = leave the snapshot alone."""
        now = time.time() * 1000
        with self._lock:
            db = self._conn()
            try:
                self._write_commit(db, root, path, mtime, size, text, now)
            except sqlite3.Error as e:
                if not is_disk_full(e):
                    raise
                # Out of space: make room, then keep at least the seen record.
                self._prune(db, root, 0.5)
                self._write_commit(db, root, path, mtime, size, UNSET if text is UNSET else None, now)
            self._prune(db, root, 1)
        return _rec(root, path, mtime, size, now)

    def mark(self, root: str, entries: list[tuple[str, float, int]]) -> list[dict]:
        """Seen records only; snapshots are kept."""
        now = time.time() * 1000
        with self._lock:
            db = self._conn()
            with transaction(db):
                db.executemany("INSERT OR REPLACE INTO seen VALUES (?, ?, ?, ?, ?)",
                               [(root, p, m, s, now) for p, m, s in entries])
            self._prune(db, root, 1)
        return [_rec(root, p, m, s, now) for p, m, s in entries]

    def rename(self, root: str, src: str, dst: str) -> int:
        """Move the records of `src` and of everything below `src/` to `dst` (replacing any
        records already there). Returns the number of seen records moved."""
        if not src or src == dst:
            return 0
        prefix = src + "/"
        moved = 0
        with self._lock:
            db = self._conn()
            with transaction(db):
                for table in ("seen", "snaps"):
                    cur = db.execute(
                        f"UPDATE OR REPLACE {table} SET path = ? || substr(path, ?) "  # fixed table names
                        "WHERE root = ? AND (path = ? OR substr(path, 1, ?) = ?)",
                        (dst, len(src) + 1, root, src, len(prefix), prefix))
                    if table == "seen":
                        moved = cur.rowcount
        return moved

    def forget(self, root: str, paths: list[str]) -> None:
        """Drop the seen records of `paths` (snapshots are kept): an undone Mark as seen of new files."""
        with self._lock:
            db = self._conn()
            with transaction(db):
                db.executemany("DELETE FROM seen WHERE root = ? AND path = ?", [(root, p) for p in dict.fromkeys(paths)])

    def clear(self, root: str) -> tuple[list[str], float]:
        """Forget every seen record and snapshot of `root`, and start its history again now (so
        nothing counts as new). Returns the paths that had a record and the new `since`."""
        now = time.time() * 1000
        with self._lock:
            db = self._conn()
            with transaction(db):
                paths = [p for (p,) in db.execute("SELECT path FROM seen WHERE root = ?", (root,))]
                db.execute("DELETE FROM seen WHERE root = ?", (root,))
                db.execute("DELETE FROM snaps WHERE root = ?", (root,))
                db.execute("INSERT OR REPLACE INTO roots VALUES (?, ?)", (root, now))
        return paths, now

    def _prune(self, db, root: str, factor: float) -> None:
        """LRU: oldest snapshots (all roots) and oldest seen records (this root) go first."""
        max_chars = self.snapshots_total_chars * factor
        max_count = int(self.snapshots_max * factor)
        max_seen = int(self.seen_max_per_root * factor)
        with transaction(db):
            self._prune_locked(db, root, max_chars, max_count, max_seen)

    @staticmethod
    def _prune_locked(db, root: str, max_chars: float, max_count: int, max_seen: int) -> None:
        chars, count = db.execute("SELECT coalesce(sum(chars), 0), count(*) FROM snaps").fetchone()
        if chars > max_chars or count > max_count:
            drop = []
            for r, p, n in db.execute("SELECT root, path, chars FROM snaps ORDER BY viewed_at, rowid"):
                if chars <= max_chars and count <= max_count:
                    break
                drop.append((r, p))
                chars -= n
                count -= 1
            db.executemany("DELETE FROM snaps WHERE root = ? AND path = ?", drop)
        (n,) = db.execute("SELECT count(*) FROM seen WHERE root = ?", (root,)).fetchone()
        if n > max_seen:
            db.execute("DELETE FROM seen WHERE rowid IN (SELECT rowid FROM seen WHERE root = ? "
                       "ORDER BY viewed_at, rowid LIMIT ?)", (root, n - max_seen))


def seen_disabled_reason(settings) -> str | None:
    """Read-only mode never writes inside the browsed folder: no history if the data dir overlaps it."""
    if settings.root is None:
        return "no folder selected"
    if settings.data_dir_overlaps_root():
        return "changes history disabled: the data dir overlaps the folder"
    return None
