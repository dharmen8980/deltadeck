"""File history: previous bytes of a root-relative path, newest first, pruned to `keep` versions.

    <store dir>/history/<sha256(path)>/<id>        previous bytes of <path>
    <store dir>/history/<sha256(path)>/<id>.json   manifest {id, path, saved_at, size, sha256, reason}
"""

from __future__ import annotations

import contextlib
import os
import time

from ...core.atomic import read_json_dict, write_json_atomic
from ...core.hashing import copy_hashed, sha256_hex
from ...core.layout import HISTORY_DIR
from .ids import ID_RE, RecoveryError, check_id, new_id


class History:
    def __init__(self, data_dir: str, keep: int):
        self.base = os.path.join(data_dir, HISTORY_DIR)
        self.keep = keep
        os.makedirs(self.base, mode=0o700, exist_ok=True)

    def _dir(self, path: str) -> str:
        return os.path.join(self.base, sha256_hex(path))

    def save(self, path: str, src, reason: str) -> dict:
        """Copy the current bytes of `src` (an open binary file object for the file at
        root-relative `path`, opened without following symlinks) into history."""
        d = self._dir(path)
        os.makedirs(d, mode=0o700, exist_ok=True)
        vid = new_id()
        dst = os.path.join(d, vid)
        try:
            src.seek(0)
            with open(dst, "xb") as fo:
                sha, size = copy_hashed(src, fo)
                fo.flush()
                os.fsync(fo.fileno())
            man = {"id": vid, "path": path, "saved_at": time.time(), "size": size,
                   "sha256": sha, "reason": reason}
            write_json_atomic(dst + ".json", man)
        except BaseException:
            for p in (dst, dst + ".json"):
                with contextlib.suppress(OSError):
                    os.unlink(p)
            raise
        self._prune(d)
        return man

    def _manifests(self, d: str) -> list[dict]:
        try:
            names = os.listdir(d)
        except OSError:
            return []
        out = []
        for n in names:
            if n.endswith(".json") and ID_RE.match(n[:-5]):
                m = read_json_dict(os.path.join(d, n))
                if m and m.get("id") == n[:-5] and os.path.isfile(os.path.join(d, n[:-5])):
                    out.append(m)
        out.sort(key=lambda m: m["id"], reverse=True)
        return out

    def _prune(self, d: str) -> None:
        for m in self._manifests(d)[self.keep:]:
            for p in (os.path.join(d, m["id"]), os.path.join(d, m["id"] + ".json")):
                with contextlib.suppress(OSError):
                    os.unlink(p)

    def list(self, path: str) -> list[dict]:
        return [m for m in self._manifests(self._dir(path)) if m.get("path") == path]

    def get(self, path: str, vid: str) -> tuple[dict, str]:
        check_id(vid)
        d = self._dir(path)
        man = read_json_dict(os.path.join(d, vid + ".json"))
        blob = os.path.join(d, vid)
        if not man or man.get("path") != path or not os.path.isfile(blob):
            raise RecoveryError(404, "version not found")
        return man, blob

    def rekey(self, old: str, new: str) -> None:
        """History follows moves: re-file every version of `old` (or of files below the folder
        `old`) under the corresponding new path."""
        try:
            keys = os.listdir(self.base)
        except OSError:
            return
        for k in keys:
            d = os.path.join(self.base, k)
            for m in self._manifests(d):
                p = m.get("path", "")
                if p != old and not p.startswith(old + "/"):
                    continue
                np = new + p[len(old):]
                nd = self._dir(np)
                os.makedirs(nd, mode=0o700, exist_ok=True)
                os.replace(os.path.join(d, m["id"]), os.path.join(nd, m["id"]))
                write_json_atomic(os.path.join(nd, m["id"] + ".json"), {**m, "path": np})
                with contextlib.suppress(OSError):
                    os.unlink(os.path.join(d, m["id"] + ".json"))
                self._prune(nd)
            with contextlib.suppress(OSError):
                os.rmdir(d)  # only if now empty
