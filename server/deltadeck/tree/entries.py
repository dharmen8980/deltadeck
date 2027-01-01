"""The tree's records (Entry, Change), the directory sig a directory pass compares, and the pacer
that keeps backstop passes from hogging a core."""

from __future__ import annotations

import os
import threading
import time
from dataclasses import dataclass, field

RACY_NS = 3_000_000_000  # a directory modified this recently may change again within its mtime tick
FUTURE_SKEW_NS = 60_000_000_000  # dated further ahead than this (a server clock ahead): trusted anyway
PACE_EVERY = 512  # backstop passes sleep briefly every this many stats, so they never hog a core
PACE_SLEEP_S = 0.002
CANCEL_CHECK_EVERY = 64  # the pacer looks at its cancel flag every this many stats
KIND_CACHE_MAX = 20000  # Store._kind_cache is cleared once a commit leaves it larger than this


def dir_sig(st: os.stat_result, now_ns: int) -> tuple[int, int, int] | None:
    """What a directory pass compares: (mtime, ctime, inode). ctime cannot be set back by tools that
    restore mtimes (tar, rsync -t). None (always re-list) while the directory is too fresh to trust:
    a change within the same mtime tick would not show (FAT has 2 s ticks). A directory dated more
    than FUTURE_SKEW_NS ahead (a file server whose clock runs ahead) is trusted, or it would be
    re-listed on every pass until the local clock caught up; its next change still moves its mtime."""
    age = now_ns - max(st.st_mtime_ns, st.st_ctime_ns)
    if -FUTURE_SKEW_NS < age < RACY_NS:
        return None
    return (st.st_mtime_ns, st.st_ctime_ns, st.st_ino)


class Cancelled(Exception):
    """A backstop pass was stopped (shutdown or folder switch) before it finished."""


def pacer(every: int = PACE_EVERY, pause: float = PACE_SLEEP_S, cancel: threading.Event | None = None):
    """Called once per stat by a backstop pass: sleeps `pause` every `every` calls, and raises
    Cancelled once `cancel` is set."""
    n = 0

    def tick() -> None:
        nonlocal n
        n += 1
        if n % CANCEL_CHECK_EVERY == 0 and cancel is not None and cancel.is_set():
            raise Cancelled
        if pause and n % every == 0:
            time.sleep(pause)

    return tick


@dataclass(frozen=True)
class Entry:
    path: str
    name: str
    size: int
    mtime_ns: int
    kind: str
    ext: str

    @property
    def sig(self) -> tuple[int, int]:
        return (self.size, self.mtime_ns)

    def to_json(self) -> dict:
        return {"path": self.path, "name": self.name, "size": self.size,
                "mtime": self.mtime_ns / 1e9, "kind": self.kind, "ext": self.ext}


@dataclass
class Change:
    version: int = 0
    added: list[str] = field(default_factory=list)
    modified: list[str] = field(default_factory=list)
    deleted: list[str] = field(default_factory=list)
    renames: list[dict] = field(default_factory=list)
    dirs_changed: bool = False
    hidden_changed: bool = False  # the topmost hidden items (Store.hidden, the Hidden files dialog) changed
    ignored_changed: bool = False  # which visible items git ignores (the tree's dimmed ones) changed

    def empty(self) -> bool:
        return not (self.added or self.modified or self.deleted or self.renames or self.dirs_changed
                    or self.hidden_changed or self.ignored_changed)

    def to_json(self) -> dict:
        return {
            "version": self.version, "added": self.added, "modified": self.modified,
            "deleted": self.deleted, "renames": self.renames, "dirs_changed": self.dirs_changed,
            "hidden_changed": self.hidden_changed, "ignored_changed": self.ignored_changed,
        }
