"""Trash: deleted files and folders, restorable until purged.

    <store dir>/trash/<id>/item             the deleted file or folder
    <store dir>/trash/<id>/manifest.json    {id, original_path, deleted_at, kind, size, file_count, name}
"""

from __future__ import annotations

import contextlib
import os
import shutil
import stat as stat_mod
import time

from ...core.atomic import read_json_dict, write_json_atomic
from ...core.layout import TRASH_DIR
from ...fs.fsops import fsync_dir, move_any, tree_stats
from .ids import ID_RE, RecoveryError, check_id, new_id


class Trash:
    def __init__(self, data_dir: str):
        self.base = os.path.join(data_dir, TRASH_DIR)
        os.makedirs(self.base, mode=0o700, exist_ok=True)

    def put(self, src_dir_fd: int, name: str, rel: str) -> dict:
        """Move the entry `name` of the folder `src_dir_fd` (root-relative path `rel`) to trash."""
        tid = new_id()
        d = os.path.join(self.base, tid)
        st = os.stat(name, dir_fd=src_dir_fd, follow_symlinks=False)
        if stat_mod.S_ISLNK(st.st_mode):
            raise RecoveryError(403, "symlinks cannot be deleted through the viewer")
        is_dir = stat_mod.S_ISDIR(st.st_mode)
        os.mkdir(d, 0o700)
        man = {"id": tid, "original_path": rel, "deleted_at": time.time(),
               "kind": "dir" if is_dir else "file", "size": 0, "file_count": 0,
               "name": os.path.basename(rel)}
        item = os.path.join(d, "item")
        try:
            # write the manifest first so an interrupted move is still restorable/purgeable
            write_json_atomic(os.path.join(d, "manifest.json"), man)
            move_any(name, item, src_dir_fd=src_dir_fd)
        except BaseException:
            if not os.path.lexists(item):
                shutil.rmtree(d, ignore_errors=True)
            raise
        size, count = tree_stats(item)
        man.update(size=size, file_count=count)
        write_json_atomic(os.path.join(d, "manifest.json"), man)
        fsync_dir(d)
        return man

    def get(self, tid: str) -> tuple[dict, str]:
        check_id(tid)
        d = os.path.join(self.base, tid)
        man = read_json_dict(os.path.join(d, "manifest.json"))
        item = os.path.join(d, "item")
        if not man or man.get("id") != tid or not os.path.lexists(item):
            raise RecoveryError(404, "trash item not found")
        return man, item

    def list(self) -> list[dict]:
        try:
            names = os.listdir(self.base)
        except OSError:
            return []
        out = []
        for n in names:
            if ID_RE.match(n):
                with contextlib.suppress(OSError):
                    out.append(self.get(n)[0])
        out.sort(key=lambda m: m["id"], reverse=True)
        return out

    def take(self, tid: str, dst_dir_fd: int, dst_name: str) -> dict:
        man, item = self.get(tid)
        move_any(item, dst_name, dst_dir_fd=dst_dir_fd, noreplace=True)
        shutil.rmtree(os.path.join(self.base, tid), ignore_errors=True)
        return man

    def purge(self, tid: str) -> dict:
        man, _item = self.get(tid)
        shutil.rmtree(os.path.join(self.base, tid))
        return man

    def purge_all(self) -> int:
        n = 0
        for m in self.list():
            shutil.rmtree(os.path.join(self.base, m["id"]), ignore_errors=True)
            n += 1
        return n
