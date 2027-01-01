"""SearchIndex's upkeep (deltadeck.search): reading a file, adding, replacing and removing its rows,
files that failed, old SQLite's tombstones, and applying one change from the store."""

from __future__ import annotations

import logging
import os
import sqlite3
import time

from ..docx import DOCX_MAX, DocxError, convert_cached
from ..fs.names import extract
from ..store import Entry
from . import schema
from .constants import (
    INDEXED_KINDS,
    RETRY_INTERVAL,
    TOMBSTONE_REBUILD_BYTES,
    TOMBSTONE_REBUILD_MIN,
)
from .selection import indexable, selection_key
from .words import delete_names, insert_names

log = logging.getLogger(__package__)  # "deltadeck.search"


class IndexMaintenance:
    """The write half of SearchIndex: state lives on the index (see SearchIndex.__init__)."""

    def _read(self, e: Entry) -> tuple[str | None, bool]:
        """(text, False), or (None, lasting): lasting = the file cannot be indexed as it is (a
        conversion error, too large); else an I/O error (a permission), tried again next start."""
        if e.kind == "docx":
            return self._read_docx(e)
        if e.kind not in INDEXED_KINDS or e.size > self.max_bytes:
            return None, True
        # Entries come from the store, which only holds vetted in-root paths.
        try:
            with open(os.path.join(self.root, *e.path.split("/")), "rb") as f:
                data = f.read(self.max_bytes + 1)
        except OSError:
            return None, False
        if len(data) > self.max_bytes:
            return None, False  # grew since the scan: the change that follows reads it again
        return data.decode("utf-8", errors="replace"), False

    def _read_docx(self, e: Entry) -> tuple[str | None, bool]:
        """The document's markdown (deltadeck.docx, cached), up to the search limit. Converted under
        the background lock and a lower XML limit, so indexing never holds up a viewer request."""
        if e.size > DOCX_MAX:
            return None, True
        try:
            text = convert_cached(os.path.join(self.root, *e.path.split("/")), images=False,
                                  background=True).markdown
        except DocxError:
            return None, True  # broken, encrypted, an Office lock file (~$x.docx), too large
        except OSError:
            return None, False
        if len(text.encode("utf-8")) > self.max_bytes:
            return None, True
        return text, False

    def _row(self, path: str):
        """(id, size, mtime_ns) of the indexed version of `path`, or None. Lock held."""
        if self._db is None:
            return None
        return self._db.execute("SELECT id, size, mtime_ns FROM files WHERE path = ?", (path,)).fetchone()

    def _delete_row(self, row) -> None:
        db = self._begin()
        db.execute("DELETE FROM files WHERE id = ?", (row[0],))
        delete_names(db, row[0])
        if self.delete_mode:
            db.execute("DELETE FROM docs WHERE rowid = ?", (row[0],))
        else:
            # Without contentless_delete the tokens cannot be removed: the row is only unlinked
            # (queries join on `files`, ids are never reused) and the index rebuilt when too many.
            self._dead += 1
            self._dead_bytes += row[1]
            db.executemany("UPDATE info SET value = ? WHERE key = ?",
                           ((str(self._dead), "dead"), (str(self._dead_bytes), "dead_bytes")))
        self._count -= 1
        self._bytes -= row[1]
        self._pending += 1

    def _is_failed(self, e: Entry) -> bool:
        f = self._failed.get(e.path)
        return f is not None and (f[0], f[1]) == e.sig

    def _mark_failed(self, e: Entry, lasting: bool) -> None:
        """This version of the file could not be read or converted: skip it until it changes.
        Lock held."""
        self._failed[e.path] = (e.size, e.mtime_ns, lasting)
        if lasting:
            self._begin().execute("INSERT OR REPLACE INTO skipped VALUES (?, ?, ?)", (e.path, e.size, e.mtime_ns))
            self._pending += 1
        if self._allowed is not None and e.path in self._allowed:
            self._replan = True  # its slot can go to the next file in line

    def _unfail(self, path: str) -> None:
        """Lock held."""
        f = self._failed.pop(path, None)
        if f is not None and f[2] and self._db is not None:
            self._begin().execute("DELETE FROM skipped WHERE path = ?", (path,))
            self._pending += 1

    def _too_many_dead(self) -> bool:
        return not self.delete_mode and (self._dead >= max(TOMBSTONE_REBUILD_MIN, self._count + 1)
                                         or self._dead_bytes >= max(TOMBSTONE_REBUILD_BYTES, self._bytes + 1))

    def _rebuild_tombstoned(self) -> None:
        """Old SQLite only: recreate the FTS table and forget every row; the next sync re-reads."""
        with self._lock:
            if self._db is None:
                return
            self.commit()
            schema.clear(self._db)
            self._dead = self._dead_bytes = self._count = self._bytes = 0

    def _wanted(self, e: Entry) -> bool:
        return indexable(e, self.max_bytes) and (self._allowed is None or e.path in self._allowed)

    def _flush_writes(self, commit: bool) -> None:
        if commit:
            self.commit()
        else:
            self._maybe_commit()

    def remove(self, path: str, *, commit: bool = True) -> None:
        with self._lock:
            if self._db is None:
                return
            try:
                row = self._row(path)
                if row is not None:
                    self._delete_row(row)
                self._unfail(path)
                if commit:
                    self.commit()
            except sqlite3.OperationalError as e:
                self._write_failed(e)

    def upsert(self, e: Entry, *, commit: bool = True) -> None:
        with self._lock:
            if self._db is None or self._stopped.is_set():
                return
            cur = self._row(e.path)
        if cur is not None and (cur[1], cur[2]) == e.sig:
            return
        if not self._wanted(e):
            if cur is not None:
                self.remove(e.path, commit=commit)
            return
        if self._is_failed(e) or (cur is None and self._disk_full):
            return
        body, lasting = self._read(e)
        # code files: their identifiers, for completion (outside the lock: a regex pass over the text)
        names = extract(body, e.ext) if body is not None and e.kind == "code" else ()
        with self._lock:
            if self._stopped.is_set() or self._db is None:
                return
            # the file may have been removed/changed while reading
            live = self.store.get(e.path)
            if live is not None and live.sig != e.sig:
                return  # we hold a stale Entry; the upsert for the live version owns the row
            try:
                row = self._row(e.path)
                if row is not None and live is not None and (row[1], row[2]) == live.sig:
                    return  # someone already indexed exactly this version
                if row is not None:
                    self._delete_row(row)
                if live is not None:
                    if body is None:
                        self._mark_failed(e, lasting)
                    elif self._count + 1 > self.max_files or self._bytes + e.size > self.max_total_bytes:
                        self._replan = True  # over a cap now: choose again
                    else:
                        self._unfail(e.path)
                        db = self._begin()
                        c = db.execute("INSERT INTO files(path, size, mtime_ns, ext) VALUES (?, ?, ?, ?)",
                                       (e.path, e.size, e.mtime_ns, e.ext))
                        db.execute("INSERT INTO docs(rowid, body) VALUES (?, ?)", (c.lastrowid, body))
                        if names:
                            insert_names(db, c.lastrowid, names)
                        self._count += 1
                        self._bytes += e.size
                        self._pending += 1
                        self._pending_bytes += len(body)
                self._flush_writes(commit)
            except sqlite3.OperationalError as err:
                self._write_failed(err)

    def _changes_choice(self, e: Entry, allowed: set[str]) -> bool:
        """A cap is in force: True when this added or changed file may change which files are
        chosen (then a full re-plan). A file that sorts after the last one chosen is let in right
        here if there is room left, as the plan would."""
        cutoff = self._cutoff
        if e.path in allowed:
            if not indexable(e, self.max_bytes):
                return True  # its slot opens up
            with self._lock:
                row = self._row(e.path)
            if row is not None and row[1] == e.size:
                return False  # same size: same place in line, same bytes
            return self._limit == "bytes" or cutoff is None or selection_key(e) > cutoff
        if not indexable(e, self.max_bytes) or self._is_failed(e):
            return False
        key = selection_key(e)
        if cutoff is None or key < cutoff:
            return True  # it outranks a chosen file
        if len(allowed) < self.max_files and self._planned + e.size <= self.max_total_bytes:
            allowed.add(e.path)
            self._planned += e.size
            self._cutoff = key
        return False

    def apply_change(self, change_json: dict) -> None:
        """Bring the index up to date with one change; the work is proportional to the files in
        it. When a cap is in force and the change may alter the choice of files, the full re-plan
        runs in the background (at most every REPLAN_INTERVAL s): the change handler never waits."""
        if self._stopped.is_set():
            return
        gen = self._gen
        try:
            replan = False
            allowed = self._allowed
            for p in [*change_json["deleted"], *(r["from"] for r in change_json["renames"])]:
                if allowed is not None and p in allowed:
                    replan = True  # a slot and its bytes opened up: the next file in line gets them
                self.remove(p, commit=False)
            for p in [*change_json["added"], *change_json["modified"], *(r["to"] for r in change_json["renames"])]:
                e = self.store.get(p)
                if e is None:
                    continue
                if allowed is not None and self._changes_choice(e, allowed):
                    replan = True
                self.upsert(e, commit=False)
            self.commit()
            self._indexable_dirty = True
            if self._too_many_dead():
                self._request_build()  # old SQLite: recreate the FTS table and read everything again
            elif replan or self._replan or (self._limit in ("disk", "error")
                                            and time.monotonic() - self._last_sync >= RETRY_INTERVAL):
                self._schedule_replan()
        except sqlite3.DatabaseError:
            log.exception("search index broken; rebuilding")
            self._broken(gen)

    def _broken(self, gen: int) -> None:
        """A query or write hit a corrupt database: start over (once per database) and rebuild."""
        with self._lock:
            if gen != self._gen or self._stopped.is_set():
                return  # already reset
            self._reset()
        self._request_build()
