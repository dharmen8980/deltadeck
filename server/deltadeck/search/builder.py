"""SearchIndex's background work (deltadeck.search): the build, full syncs with the store and
re-plans over a cap, the start-up check of a reused database, stop, and the status."""

from __future__ import annotations

import contextlib
import logging
import sqlite3
import threading
import time

from ..core.sqlite import open_db
from .constants import CACHE_KIB, REPLAN_INTERVAL
from .selection import indexable, plan, selection_key

log = logging.getLogger(__package__)  # "deltadeck.search"


class IndexBuilder:
    """The sync half of SearchIndex: state lives on the index (see SearchIndex.__init__)."""

    def _request_build(self) -> None:
        """Rebuild or catch up in the background (corruption, old SQLite's tombstones); a build
        that is running picks the request up."""
        with self._threads:
            if self._stopped.is_set():
                return
            self._replan = True
            if self._builder is not None:
                return
            self.indexing = True
            self._builder = threading.Thread(target=self.build, name="search-index", daemon=True)
            self._builder.start()

    def _schedule_replan(self) -> None:
        with self._threads:
            self._replan = True
            if self._replanner is None and not self._stopped.is_set():
                self._replanner = threading.Thread(target=self._replan_loop, name="search-replan", daemon=True)
                self._replanner.start()

    def _replan_loop(self) -> None:
        try:
            while not self._stopped.is_set():
                wait = self._last_sync + REPLAN_INTERVAL - time.monotonic()
                if wait > 0 and self._stopped.wait(wait):
                    break
                with self._sync_lock:
                    if self._replan and not self._stopped.is_set():
                        gen = self._gen
                        try:
                            self._sync_locked()
                        except sqlite3.DatabaseError:
                            log.exception("search index broken; rebuilding")
                            self._broken(gen)
                with self._threads:
                    if not self._replan or self._stopped.is_set():
                        self._replanner = None
                        return
        except Exception:  # pragma: no cover
            log.exception("search re-plan failed")
        with self._threads:
            self._replanner = None

    def flush(self) -> None:
        """Wait for a running build, then run a pending re-plan now (tests, shutdown-free callers)."""
        t = self._builder
        if t is not None:
            t.join()
        with self._sync_lock:
            if self._replan and not self._stopped.is_set():
                self._sync_locked()

    def stop(self) -> None:
        """App shut down (root switch): abandon any background build (the thread cannot be killed;
        it checks the flag), close the database (a temporary one is deleted) and release it for
        the next viewer of this folder."""
        self._stopped.set()
        with self._lock:
            self._close()
            self._release_lock()
            self._remove_tmp()

    def _sync_locked(self) -> None:
        if self._too_many_dead():
            self._rebuild_tombstoned()
        self._replan = False
        self._disk_full = False  # try again (a write that fails sets it anew)
        entries = self.store.all_entries()
        allowed, total, reason, cutoff, used = plan(entries, self.max_bytes, self.max_files, self.max_total_bytes,
                                                    self._is_failed)
        self._allowed, self._indexable, self._cutoff, self._planned = allowed, total, cutoff, used
        self._indexable_dirty = False
        self._limit = reason
        with self._lock:  # forget the failures of files that are gone or changed
            if self._db is None:
                return
            for p, (size, mtime, _lasting) in list(self._failed.items()):
                e = self.store.get(p)
                if e is None or e.sig != (size, mtime):
                    self._unfail(p)
        # drop rows of files that are gone or no longer chosen, a page at a time; note the ones
        # that are up to date (the store's own path strings: no copies), which need no upsert
        current: set[str] = set()
        last = 0
        while not self._stopped.is_set():
            with self._lock:
                if self._db is None:
                    return
                page = self._db.execute("SELECT id, path, size, mtime_ns FROM files WHERE id > ? ORDER BY id"
                                        " LIMIT 1000", (last,)).fetchall()
            if not page:
                break
            last = page[-1][0]
            for _id, p, size, mtime in page:
                e = self.store.get(p)
                if e is None or not self._wanted(e):
                    self.remove(p, commit=False)
                elif e.sig == (size, mtime):
                    current.add(e.path)
            self._maybe_commit()
        entries = [e for e in entries if e.path not in current and (allowed is None or e.path in allowed)]
        del current
        entries.sort(key=selection_key)  # documents first: searchable soonest
        for e in entries:
            if self._stopped.is_set():
                return
            self.upsert(e, commit=False)
        self.commit()
        self._last_sync = time.monotonic()

    def sync_with_store(self) -> None:
        with self._sync_lock:
            self._sync_locked()

    def _check(self) -> bool:
        """Is the database that was there on start sound? PRAGMA quick_check on a second, read-only
        connection, so searches go on meanwhile. Damage it misses shows when a query fails (then
        search() resets)."""
        if self.location == "memory":
            return True
        try:
            c = open_db(self.db_path, check_same_thread=True)
        except sqlite3.Error:
            return False
        try:
            c.execute("PRAGMA query_only=1")
            c.execute(f"PRAGMA cache_size=-{CACHE_KIB // 4}")
            c.execute("PRAGMA mmap_size=0")
            rows = c.execute("PRAGMA quick_check(1)").fetchall()
            return rows == [("ok",)]
        except sqlite3.OperationalError as e:
            log.info("search index check skipped: %s", e)
            return True  # busy or the like: cannot tell
        except sqlite3.DatabaseError:
            return False
        finally:
            c.close()

    def _checkpoint(self) -> None:
        """After a build: fold the WAL into the database and truncate it."""
        if self.location == "memory":
            return
        with self._lock:
            if self._db is not None and not self._in_tx:
                with contextlib.suppress(sqlite3.Error):
                    self._db.execute("PRAGMA wal_checkpoint(TRUNCATE)")

    def _sync_all(self) -> None:
        for attempt in range(2):
            try:
                self.sync_with_store()
                self.sync_with_store()  # catch anything that changed during the first pass
                for _ in range(3):  # a change pushed it over a cap, or a chosen file failed: again
                    if not self._replan or self._stopped.is_set():
                        break
                    self.sync_with_store()
                return
            except sqlite3.DatabaseError:
                if attempt or self._stopped.is_set():
                    raise
                log.exception("search index broken; rebuilding")
                self._reset()

    def build(self) -> None:
        try:
            self._sync_all()
            self._checkpoint()
            if self._reused and not self._stopped.is_set():
                # a database from an earlier run: check it now, searchable meanwhile (a few
                # seconds for a few hundred MB, on its own connection)
                self._reused = False
                self.indexing = False
                if not self._check() and not self._stopped.is_set():
                    log.warning("search index %s is damaged; rebuilding", self.db_path)
                    self._reset()
                    self.indexing = True
                    self._sync_all()
                    self._checkpoint()
        except Exception:  # pragma: no cover
            log.exception("search index build failed")
        finally:
            with self._threads:
                self._builder = None
                self.indexing = False
            if self._replan and not self._stopped.is_set():
                self._schedule_replan()  # asked for while the build was finishing

    def start_background_build(self) -> threading.Thread:
        with self._threads:
            t = threading.Thread(target=self.build, name="search-index", daemon=True)
            self._builder = t
            self.indexing = True
            t.start()
        return t

    def status(self) -> dict:
        if self._indexable_dirty and not self.indexing:  # files came or went since the last plan
            self._indexable_dirty = False
            self._indexable = sum(1 for e in self.store.all_entries()
                                  if indexable(e, self.max_bytes) and not self._is_failed(e))
        return {"indexing": self.indexing, "indexed_files": max(0, self._count),
                "indexable_files": self._indexable, "limit_reached": bool(self._limit),
                "limit_reason": self._limit or None}
