"""SearchIndex: the index's state, composed from its database, upkeep, background and query halves."""

from __future__ import annotations

import sqlite3
import threading

from ..core.units import MB
from ..store import Store
from .builder import IndexBuilder
from .constants import CONTENTLESS_DELETE, DEFAULT_MAX_FILES, DEFAULT_MAX_TOTAL_MB
from .db import IndexDb
from .maintenance import IndexMaintenance
from .querying import IndexQueries
from .schema import MEMORY


class SearchIndex(IndexDb, IndexMaintenance, IndexBuilder, IndexQueries):
    def __init__(self, store: Store, max_bytes: int, *, index_dir: str | None = None,
                 max_files: int = DEFAULT_MAX_FILES, max_total_bytes: int = int(DEFAULT_MAX_TOTAL_MB * MB),
                 contentless_delete: bool | None = None):
        self.store = store
        self.root = store.root
        self.max_bytes = max_bytes
        self.max_files = max(1, int(max_files))
        self.max_total_bytes = max(1, int(max_total_bytes))
        self.delete_mode = CONTENTLESS_DELETE if contentless_delete is None else contentless_delete
        self.indexing = True
        self._stopped = threading.Event()  # set when the owning app shuts down (root switch): ends a build
        self._lock = threading.RLock()  # the connection and the counters
        self._sync_lock = threading.Lock()  # one sync_with_store at a time
        self._index_dir = index_dir
        self._lock_fd: int | None = None
        self._tmp_dir: str | None = None
        self.db_path = MEMORY
        self.location = "memory"  # "data" | "temp" | "memory"
        # cap state (plan_selection)
        self._allowed: set[str] | None = None
        self._indexable = 0
        self._limit = ""  # "", "files", "bytes", "disk"
        self._replan = False
        self._disk_full = False
        self._count = 0  # rows / file bytes indexed (committed or pending)
        self._bytes = 0
        self._pending = 0
        self._pending_bytes = 0
        self._in_tx = False
        self._dead = 0  # old SQLite: unlinked rows and their files' bytes
        self._dead_bytes = 0
        # files that could not be read or converted, path -> (size, mtime_ns, kept in the db): not
        # read again until they change, and left out of the plan so they take no slot. Conversion
        # failures are kept in the `skipped` table across restarts, I/O errors (permissions) only
        # until the next start.
        self._failed: dict[str, tuple[int, int, bool]] = {}
        self._cutoff: tuple | None = None  # plan: selection_key of the last file let in
        self._planned = 0  # plan: bytes of the files let in
        self._indexable_dirty = False  # recount indexable files on the next status()
        self._last_sync = float("-inf")  # time.monotonic() of the last full sync
        self._reused = False  # the database was there already (checked in the build thread)
        self._gen = 0  # bumped by _reset: one reset per broken database
        self._threads = threading.Lock()  # starting the build / re-plan threads
        self._builder: threading.Thread | None = None
        self._replanner: threading.Thread | None = None
        self._db: sqlite3.Connection | None = self._open()
