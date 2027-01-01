"""SearchIndex's database (deltadeck.search): where it opens (data dir, temp file, memory), the
connection's lifetime, batched transactions and what a failed write leaves."""

from __future__ import annotations

import contextlib
import logging
import os
import shutil
import sqlite3
import tempfile

from ..core.sqlite import is_disk_full, open_db
from ..fs.pathnames import path_within
from . import schema
from .constants import BATCH_BYTES, BATCH_FILES, TEMP_PREFIX
from .schema import MEMORY, Stale
from .storage import index_file, sweep_temp, try_lock, unlink_db

log = logging.getLogger(__package__)  # "deltadeck.search"


class IndexDb:
    """The database half of SearchIndex: state lives on the index (see SearchIndex.__init__)."""

    def _open(self) -> sqlite3.Connection:
        if self._index_dir is not None:
            try:
                db = self._open_data(self._index_dir)
                if db is not None:
                    return db
            except (OSError, sqlite3.Error) as e:
                log.warning("search index: %s unusable (%s); using a temporary file", self._index_dir, e)
                self._release_lock()
        return self._open_temp()

    def _open_data(self, index_dir: str) -> sqlite3.Connection | None:
        os.makedirs(index_dir, mode=0o700, exist_ok=True)
        path = index_file(index_dir, self.root)
        fd = try_lock(path + ".lock")
        if fd is None:
            log.info("search index %s is used by another viewer; using a temporary file", path)
            return None
        self._lock_fd = fd
        try:
            db = self._connect(path)
        except Stale as e:
            log.info("search index %s: %s; rebuilding", path, e)
            unlink_db(path)
            db = self._connect(path)
        self.db_path, self.location = path, "data"
        return db

    def _open_temp(self) -> sqlite3.Connection:
        tmp = tempfile.gettempdir()
        if not path_within(tmp, self.root):
            sweep_temp(tmp)
            try:
                self._tmp_dir = tempfile.mkdtemp(prefix=TEMP_PREFIX)
                # held while in use, so that sweep_temp in another process leaves it alone
                self._lock_fd = try_lock(os.path.join(self._tmp_dir, ".lock"))
                path = os.path.join(self._tmp_dir, "index.sqlite3")
                db = self._connect(path)
                self.db_path, self.location = path, "temp"
                return db
            except (OSError, sqlite3.Error) as e:
                log.warning("search index: no temporary file (%s); keeping it in memory", e)
                self._release_lock()
                self._remove_tmp()
        # the only place left would be inside the browsed folder
        db = self._connect(MEMORY)
        self.db_path, self.location = MEMORY, "memory"
        return db

    def _connect(self, path: str) -> sqlite3.Connection:
        fresh = path == MEMORY or schema.prepare_file(path)
        db = open_db(path)
        try:
            schema.configure(db, path)
            want = schema.info_for(self.root, self.delete_mode)
            if not fresh:
                self._dead, self._dead_bytes, failed = schema.load(db, want)
                self._failed = {p: (size, mtime, True) for p, size, mtime in failed}
            else:
                schema.create(db, want, self.delete_mode)
                self._dead = self._dead_bytes = 0
                self._failed = {}
            self._reused = not fresh
            self._count, self._bytes = schema.totals(db)
        except Stale:
            db.close()
            raise
        except sqlite3.DatabaseError as e:
            db.close()
            if fresh:
                raise
            raise Stale(str(e)) from None
        return db

    def _release_lock(self) -> None:
        if self._lock_fd is not None:
            with contextlib.suppress(OSError):
                os.close(self._lock_fd)  # closing drops the flock
            self._lock_fd = None

    def _remove_tmp(self) -> None:
        if self._tmp_dir is not None:
            shutil.rmtree(self._tmp_dir, ignore_errors=True)
            self._tmp_dir = None

    def _close(self) -> None:
        if self._db is not None:
            with contextlib.suppress(sqlite3.Error):
                if self._in_tx:
                    self._db.execute("COMMIT")
            self._db.close()
            self._db = None
        self._in_tx = False
        self._pending = self._pending_bytes = 0

    def _reset(self) -> None:
        """The database broke while in use (corruption): start over with an empty one."""
        with self._lock:
            self._gen += 1
            path = self.db_path
            with contextlib.suppress(sqlite3.Error):
                self._close()
            if self.location != "memory":
                unlink_db(path)
            try:
                self._db = self._connect(path)
            except (OSError, sqlite3.Error, Stale):
                self._release_lock()
                self._remove_tmp()
                self._db = self._open_temp()

    def _begin(self) -> sqlite3.Connection:
        assert self._db is not None
        if not self._in_tx:
            self._db.execute("BEGIN")
            self._in_tx = True
        return self._db

    def commit(self) -> None:
        with self._lock:
            if self._db is not None and self._in_tx:
                try:
                    self._db.execute("COMMIT")
                except sqlite3.OperationalError as e:
                    self._write_failed(e)
                    return
                finally:
                    self._pending = self._pending_bytes = 0
                self._in_tx = False

    def _maybe_commit(self) -> None:
        if self._pending >= BATCH_FILES or self._pending_bytes >= BATCH_BYTES:
            self.commit()

    def _write_failed(self, e: sqlite3.Error) -> None:
        """A write failed (disk full, I/O error, locked): drop the batch, keep what was committed
        and stop adding files until the next full sync, which apply_change starts after
        RETRY_INTERVAL (it also redoes the batch's deletes). Corruption is handled by the caller
        (_reset)."""
        if not isinstance(e, sqlite3.OperationalError):
            raise e
        log.warning("search index: %s; the files indexed so far stay searchable", e)
        if self._db is not None:
            with contextlib.suppress(sqlite3.Error):
                self._db.execute("ROLLBACK")
            self._in_tx = False
            self._pending = self._pending_bytes = 0
            with contextlib.suppress(sqlite3.Error):
                self._count, self._bytes = schema.totals(self._db)
            with contextlib.suppress(sqlite3.Error, ValueError):  # the rolled back batch's unlinked rows
                info = dict(self._db.execute("SELECT key, value FROM info WHERE key IN ('dead', 'dead_bytes')"))
                self._dead, self._dead_bytes = int(info.get("dead") or 0), int(info.get("dead_bytes") or 0)
        self._disk_full = True
        self._limit = "disk" if is_disk_full(e) else "error"
