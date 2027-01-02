"""Trash, file history and the audit log as edit operations (Editor mixin)."""

from __future__ import annotations

import os
import stat as stat_mod

from ..core.hashing import sha256_hex
from ..fs.fsops import fsync_fd, parent_fd
from .constants import HISTORY_TEXT_MAX
from .errors import EditError
from .recovery import RecoveryError
from .recovery.audit import AUDIT_RECENT_DEFAULT


class RecoveryOps:
    def trash_list(self) -> dict:
        return {"items": self.trash.list()}

    def trash_restore(self, tid: str, to: str | None = None):
        def fn():
            try:
                man, item = self.trash.get(tid)
            except RecoveryError as e:
                raise EditError(e.status, e.detail)
            d = self.wg.locate(to or man["original_path"])
            if d.exists:
                raise EditError(409, "a file or folder already exists at the restore location",
                                path=d.rel)
            if os.path.isdir(item) and not os.path.islink(item):
                self.wg.check_tree(item)
            scopes = [d.rel]
            top = self._make_parents(d)
            if top:
                scopes.append(top)
            with parent_fd(self.root, d.rel) as (pfd, name):
                try:
                    self.trash.take(tid, pfd, name)
                except FileExistsError:
                    raise EditError(409, "a file or folder already exists at the restore location",
                                    path=d.rel)
                fsync_fd(pfd)
            if d.rel != man["original_path"]:
                self.history.rekey(man["original_path"], d.rel)
            self.audit.log("restore", d.rel, trash_id=tid)
            return {"path": d.rel, "id": tid}, scopes, None

        return self._run(fn)

    def trash_purge(self, tid: str | None = None, everything: bool = False):
        def fn():
            if everything:
                n = self.trash.purge_all()
                self.audit.log("purge", "", size=n)
                return {"purged": n}, [], None
            if tid is None:
                raise EditError(400, "id or all:true is required")
            man = self.trash.purge(tid)
            self.audit.log("purge", man["original_path"], trash_id=tid)
            return {"purged": 1}, [], None

        return self._run(fn)

    def _history_path(self, path: str) -> str:
        return self.wg.locate(path).rel

    def history_list(self, path: str) -> dict:
        rel = self._history_path(path)
        return {"path": rel, "versions": self.history.list(rel)}

    def history_content(self, path: str, vid: str) -> tuple[dict, bytes, bool]:
        rel = self._history_path(path)
        try:
            man, blob = self.history.get(rel, vid)
        except RecoveryError as e:
            raise EditError(e.status, e.detail)
        with open(blob, "rb") as f:
            data = f.read(HISTORY_TEXT_MAX + 1)
        return man, data[:HISTORY_TEXT_MAX], len(data) > HISTORY_TEXT_MAX

    def history_restore(self, path: str, vid: str):
        def fn():
            loc = self.wg.locate(path)
            if not loc.exists:
                raise EditError(404, "file not found (restore it from the trash first)")
            if not loc.is_file:
                raise EditError(409, "a folder exists at this path")
            try:
                _man, blob = self.history.get(loc.rel, vid)
            except RecoveryError as e:
                raise EditError(e.status, e.detail)
            with open(blob, "rb") as f:
                old = f.read()  # before saving the current version, which may prune this one
            old_sha = sha256_hex(old)
            if self._current(loc.rel)["sha256"] == old_sha:
                # identical to the current file: nothing to write, no no-op version
                res = {**self._result(loc, old_sha, len(old), None), "restored_id": vid,
                       "unchanged": True}
                return res, [], None
            hid = self._history_save(loc.rel, "restore")
            sha, size = self._atomic_write(loc.rel, old, stat_mod.S_IMODE(loc.st.st_mode))
            self.audit.log("history-restore", loc.rel, size=size, sha256=sha, history_id=hid)
            return {**self._result(loc, sha, size, hid), "restored_id": vid}, [loc.rel], None

        return self._run(fn)

    def audit_recent(self, limit: int = AUDIT_RECENT_DEFAULT) -> dict:
        return {"items": self.audit.recent(limit)}
