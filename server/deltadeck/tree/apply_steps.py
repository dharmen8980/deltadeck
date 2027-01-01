"""The pure steps of a commit (TreeApplier._apply_scopes_inner): what rescanning the scopes found
(Found), and the file diff with rename inference between the old and the new files."""

from __future__ import annotations

import posixpath

from ..hiding import HiddenEntry
from .entries import Entry
from .scopes import under


class Found:
    """What rescanning a batch's scopes found: files, dirs, links, dir sigs and hidden items (seeded
    from a directory pass's listing), and the scopes that were not ignored (used)."""

    __slots__ = ("dirs", "files", "hidden", "links", "sigs", "used")

    def __init__(self, listed):
        self.files: dict[str, Entry] = dict(listed[1]) if listed else {}
        self.dirs: set[str] = set()
        self.links: dict[str, str] = dict(listed[2]) if listed else {}
        self.sigs: dict[str, tuple | None] = {}
        self.hidden: dict[str, HiddenEntry] = dict(listed[3]) if listed else {}
        self.used: list[str] = []

    def add(self, scope: str, res) -> None:
        """Merge one TreeScanner._scan_scope result."""
        self.used.append(scope)
        self.files.update(res[0])
        self.dirs |= res[1]
        self.links.update(res[2])
        self.sigs.update(res[3])
        self.hidden.update(res[4])


def file_diff(old_files: dict, new_files: dict) -> tuple[list[str], list[str], list[str]]:
    """(deleted, added, modified): modified sorted, the other two in the dicts' order."""
    deleted = [p for p in old_files if p not in new_files]
    added = [p for p in new_files if p not in old_files]
    modified = sorted(p for p in new_files if p in old_files and old_files[p].sig != new_files[p].sig)
    return deleted, added, modified


class Renames:
    """Renames found so far: the pairs in the order found, and the paths used on each side."""

    __slots__ = ("pairs", "sources", "targets")

    def __init__(self):
        self.pairs: list[dict] = []
        self.sources: set[str] = set()
        self.targets: set[str] = set()

    def pair(self, src: str, dst: str) -> None:
        self.pairs.append({"from": src, "to": dst})
        self.sources.add(src)
        self.targets.add(dst)


def infer_renames(old_files, new_files, deleted, added, modified, renames) -> Renames:
    """Pair deleted and added files: the known moves first (renames: (from, to) files or folder
    prefixes), then same (size, mtime_ns, basename), then an in-place rename in one folder. A file
    moved over an existing one leaves modified."""
    found = Renames()
    _known_moves(found, old_files, new_files, deleted, added, modified, renames)
    _same_name(found, old_files, new_files, deleted, added)
    _in_place(found, old_files, new_files, deleted, added)
    return found


def _known_moves(found, old_files, new_files, deleted, added, modified, renames) -> None:
    added_set = set(added)
    for src_root, dst_root in renames or ():
        for p in sorted(deleted):
            if p in found.sources or not under(p, src_root):
                continue
            q = dst_root + p[len(src_root):]
            if q in found.targets:
                continue
            if q in added_set:
                found.pair(p, q)
            elif q in new_files and q in old_files:  # moved over an existing file
                found.pair(p, q)
                if q in modified:
                    modified.remove(q)


def _same_name(found, old_files, new_files, deleted, added) -> None:
    """Same (size, mtime_ns, basename): the first unpaired deleted path (sorted) for each added one."""
    pool: dict[tuple, list[str]] = {}
    for p in sorted(deleted):
        e = old_files[p]
        pool.setdefault((e.size, e.mtime_ns, e.name), []).append(p)
    for p in sorted(added):
        if p in found.targets:
            continue
        e = new_files[p]
        key = (e.size, e.mtime_ns, e.name)
        cands = [c for c in pool.get(key, ()) if c not in found.sources]
        if cands:
            src = cands[0]
            pool[key].remove(src)
            found.pair(src, p)


def _by_dir_sig(files, paths, used) -> dict[tuple, list[str]]:
    out: dict[tuple, list[str]] = {}
    for p in paths:
        if p not in used:
            e = files[p]
            out.setdefault((posixpath.dirname(p), e.size, e.mtime_ns), []).append(p)
    return out


def _in_place(found, old_files, new_files, deleted, added) -> None:
    """An in-place file rename keeps size, mtime_ns and the parent dir but changes the basename.
    Only pair when the (dir, size, mtime_ns) key is unambiguous on both sides."""
    left_del = _by_dir_sig(old_files, deleted, found.sources)
    left_add = _by_dir_sig(new_files, added, found.targets)
    for key, dsts in sorted(left_add.items()):
        srcs = left_del.get(key)
        if srcs and len(srcs) == 1 and len(dsts) == 1:
            found.pair(srcs[0], dsts[0])
