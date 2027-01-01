"""Opt-in write operations (tier 3). Every mutation goes through WriteGuard.locate and runs under
one process-wide lock, inside Store.mutate so the tree/search/SSE are updated immediately."""

from __future__ import annotations

import contextlib
import os
import secrets
import stat as stat_mod
import threading
import time

from ..config.settings import ConfigError, Settings
from ..core.atomic import read_json_dict, write_json_atomic
from ..core.hashing import copy_hashed, sha256_hex, sha256_stream
from ..core.layout import ROOT_MARKER_FILE, TMP_PREFIX
from ..fs.fsops import (
    SymlinkError,
    fsync_fd,
    lstat_at,
    open_dir_chain,
    open_dir_chain_from,
    open_regular,
    parent_fd,
    rename_noreplace,
)
from ..fs.guard import PathGuard
from ..tree import Store
from .constants import TMP_NAME_TRIES
from .errors import EditError
from .guard import Loc, WriteGuard
from .ops import FileOps
from .recovery import Audit, History, RecoveryError, Trash
from .recovery_ops import RecoveryOps
from .upload import UploadOps


class Editor(FileOps, RecoveryOps, UploadOps):
    """The write operations (FileOps, RecoveryOps, UploadOps) and the plumbing they share."""

    def __init__(self, settings: Settings, guard: PathGuard, store: Store):
        self.s = settings
        self.guard = guard
        self.wg = WriteGuard(guard)
        self.store = store
        self.root = guard.root
        os.makedirs(settings.data_dir, mode=0o700, exist_ok=True)
        self.store_dir = settings.store_dir
        os.makedirs(self.store_dir, mode=0o700, exist_ok=True)
        self._check_marker()
        self.history = History(self.store_dir, settings.history_keep)
        self.trash = Trash(self.store_dir)
        self.audit = Audit(self.store_dir)
        self.lock = threading.Lock()
        self.token = secrets.token_urlsafe(32)
        old = os.umask(0o022)
        os.umask(old)
        self.new_file_mode = 0o666 & ~old

    def _check_marker(self) -> None:
        """Each root has its own store under <data>/roots/<key>; root.json records which root it
        belongs to, and a store that belongs to a different root is never used."""
        marker = os.path.join(self.store_dir, ROOT_MARKER_FILE)
        data = read_json_dict(marker)
        if data is None:
            if os.path.exists(marker):
                raise ConfigError(f"unreadable recovery store marker {marker}")
            write_json_atomic(marker, {"root": self.s.root, "created_at": time.time()})
        elif data.get("root") != self.s.root:
            raise ConfigError(f"recovery store {self.store_dir} belongs to {data.get('root')!r}, "
                              f"not {self.s.root!r}")

    # --- plumbing -----------------------------------------------------------
    def _run(self, fn):
        """(result, Change|None). Mutations are serialised by self.lock and run with the store's
        scan lock held, so watcher rescans never see half-done operations."""
        with self.lock:
            try:
                return self.store.mutate(fn)
            except RecoveryError as e:
                raise EditError(e.status, e.detail)
            except SymlinkError:
                raise EditError(403, "symlinks cannot be edited or written through")
            except FileExistsError:
                raise EditError(409, "destination exists")
            except FileNotFoundError:
                raise EditError(404, "not found")
            except IsADirectoryError:
                raise EditError(409, "destination is a folder")
            except OSError as e:
                raise EditError(500, f"file system error: {e.strerror or type(e).__name__}")

    def _current(self, rel: str) -> dict:
        with open_regular(self.root, rel) as f:
            st = os.fstat(f.fileno())
            return {"sha256": sha256_stream(f), "size": st.st_size, "mtime": st.st_mtime_ns / 1e9}

    def _history_save(self, rel: str, reason: str) -> str:
        with open_regular(self.root, rel) as f:
            return self.history.save(rel, f, reason)["id"]

    def _atomic_write(self, rel: str, source, mode: int, *, exclusive: bool = False) -> tuple[str, int]:
        """Write bytes (or a binary file object) to root-relative rel via a same-directory temp
        file, relative to the parent folder's descriptor. exclusive: fail (409) if something
        appeared at rel meanwhile. Returns (sha256, size). Never leaves the temp file behind."""
        with parent_fd(self.root, rel) as (pfd, name):
            for _ in range(TMP_NAME_TRIES):
                tmp = f"{TMP_PREFIX}{secrets.token_hex(6)}"
                try:
                    fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o600,
                                 dir_fd=pfd)
                    break
                except FileExistsError:
                    continue
            else:
                raise EditError(500, "could not create a temporary file")
            try:
                with os.fdopen(fd, "wb") as f:
                    if isinstance(source, (bytes, bytearray)):
                        f.write(source)
                        sha, size = sha256_hex(source), len(source)
                    else:
                        sha, size = copy_hashed(source, f)
                    f.flush()
                    os.fchmod(f.fileno(), mode)
                    os.fsync(f.fileno())
                cur = lstat_at(pfd, name)  # a symlink may not have appeared at the target meanwhile
                if cur is not None and stat_mod.S_ISLNK(cur.st_mode):
                    raise EditError(403, "symlinks cannot be edited or written through")
                if exclusive:
                    rename_noreplace(tmp, name, src_dir_fd=pfd, dst_dir_fd=pfd)
                else:
                    os.replace(tmp, name, src_dir_fd=pfd, dst_dir_fd=pfd)
            except BaseException:
                with contextlib.suppress(OSError):
                    os.unlink(tmp, dir_fd=pfd)
                raise
            fsync_fd(pfd)
        return sha, size

    def _mkdirs(self, names: list[str], first_missing: int, upto: int) -> str | None:
        """Create names[first_missing:upto] (each relative to its parent's descriptor);
        returns the topmost created rel path."""
        if first_missing >= upto:
            return None
        fd = open_dir_chain(self.root, names[:first_missing])
        try:
            for i in range(first_missing, upto):
                os.mkdir(names[i], dir_fd=fd)
                nfd = open_dir_chain_from(fd, names[i])
                os.close(fd)
                fd = nfd
        finally:
            os.close(fd)
        return "/".join(names[: first_missing + 1])

    def _make_parents(self, loc: Loc) -> str | None:
        """Create the missing parent folders of loc; returns the topmost created rel path."""
        names = loc.rel.split("/")
        return self._mkdirs(names, loc.first_missing, len(names) - 1)

    def _result(self, loc: Loc, sha: str, size: int, history_id) -> dict:
        with parent_fd(self.root, loc.rel) as (pfd, name):
            st = os.stat(name, dir_fd=pfd, follow_symlinks=False)
        return {"path": loc.rel, "sha256": sha, "size": size, "mtime": st.st_mtime_ns / 1e9,
                "history_id": history_id}
