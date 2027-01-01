"""Index files on disk (deltadeck.search): where a root's index lives, its lock, and the clean-up of
indexes no longer wanted (recent folders pruned, temporary ones left by a killed viewer)."""

from __future__ import annotations

import contextlib
import fcntl
import os
import re
import shutil
import time

from ..fs.pathnames import root_key
from .constants import TEMP_PREFIX, TEMP_SWEEP_AGE

DB_SUFFIXES = ("", "-wal", "-shm", "-journal")


def index_file(index_dir: str, root: str) -> str:
    return os.path.join(index_dir, root_key(root) + ".sqlite3")


def unlink_db(path: str) -> None:
    for s in DB_SUFFIXES:
        with contextlib.suppress(FileNotFoundError):
            os.unlink(path + s)


def try_lock(path: str) -> int | None:
    """An exclusive, non-blocking flock on `path` (created 0600). The fd, or None if another
    process (or another index in this one) holds it."""
    for _ in range(3):
        fd = os.open(path, os.O_RDWR | os.O_CREAT | os.O_NOFOLLOW, 0o600)
        try:
            fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except OSError:
            os.close(fd)
            return None
        # prune_indexes may have unlinked the file between our open and flock: a lock on that
        # inode guards nothing (the next opener creates a new file), so take the current one
        with contextlib.suppress(FileNotFoundError):
            st, now = os.fstat(fd), os.stat(path, follow_symlinks=False)
            if (st.st_dev, st.st_ino) == (now.st_dev, now.st_ino):
                return fd
        os.close(fd)
    return None


def prune_indexes(index_dir: str, keep_roots) -> list[str]:
    """Delete the index files of roots not in `keep_roots` (the recent folders), unless another
    viewer is using them. Returns the keys removed."""
    keep = {root_key(r) for r in keep_roots if r}
    removed = []
    try:
        names = os.listdir(index_dir)
    except OSError:
        return removed
    for name in sorted(names):
        if not name.endswith(".sqlite3") or name[:-8] in keep:
            continue
        key = name[:-8]
        if not re.fullmatch(r"[0-9a-f]{24}", key):
            continue
        db = os.path.join(index_dir, name)
        try:
            fd = try_lock(db + ".lock")
        except OSError:
            continue
        if fd is None:
            continue  # in use
        try:
            unlink_db(db)
            with contextlib.suppress(OSError):
                os.unlink(db + ".lock")
            removed.append(key)
        finally:
            os.close(fd)
    return removed


def sweep_temp(tmp: str) -> list[str]:
    """Delete temporary indexes left behind by viewers that did not stop cleanly (killed): dirs
    named TEMP_PREFIX* in `tmp`, older than TEMP_SWEEP_AGE, whose .lock no process holds."""
    removed = []
    try:
        names = os.listdir(tmp)
    except OSError:
        return removed
    now = time.time()
    for name in names:
        if not name.startswith(TEMP_PREFIX):
            continue
        d = os.path.join(tmp, name)
        try:
            st = os.lstat(d)
            if not os.path.isdir(d) or os.path.islink(d) or st.st_uid != os.getuid():
                continue
            if now - st.st_mtime < TEMP_SWEEP_AGE:
                continue  # may be being created right now
            fd = try_lock(os.path.join(d, ".lock"))
        except OSError:
            continue
        if fd is None:
            continue  # in use
        try:
            shutil.rmtree(d, ignore_errors=True)
            removed.append(name)
        finally:
            os.close(fd)
    return removed
