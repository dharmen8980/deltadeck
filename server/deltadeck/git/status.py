"""Uncommitted changes: `git status --porcelain=v2` and `git diff-index --numstat` parsed into the
/api/git/status answer (GitRepo.status), with line counts for files not in HEAD."""

from __future__ import annotations

import os
import time
from dataclasses import dataclass

from ..fs.filetypes import kind_of
from ..fs.relpath import PathError
from ..readers import CONTENT_MAX
from .blob import line_count, looks_binary
from .constants import (
    COUNT_MAX_FILES,
    NUMSTAT_FIELDS,
    ORDINARY_FIELDS,
    RENAME_FIELDS,
    STATUS_CACHE_S,
    STATUS_MAX_ENTRIES,
    STATUS_TIMEOUT,
    UNMERGED_FIELDS,
)


@dataclass
class Entry:
    status: str
    path: str  # root-relative
    orig: str | None = None  # renames: the path in HEAD (root-relative), when it may be shown
    git_path: str = ""
    git_orig: str | None = None
    whole: bool = False  # compared with nothing: every line is new (e.g. renamed in from outside the root)


def parse_status(out: bytes) -> list[Entry]:
    """The entries of `status --porcelain=v2 -z` output (paths as git spells them; submodules and
    files added then deleted again left out)."""
    toks = out.split(b"\0")
    entries: list[Entry] = []
    i = 0
    while i < len(toks):
        t = os.fsdecode(toks[i])
        i += 1
        if not t:
            continue
        kind = t[0]
        if kind == "1":
            f = t.split(" ", ORDINARY_FIELDS - 1)
            if len(f) < ORDINARY_FIELDS or not f[2].startswith("N"):
                continue  # submodule
            x, y = f[1][0], f[1][1]
            if x == "A" and y == "D":
                continue  # added, then deleted again: nothing against HEAD
            st = "A" if x == "A" else "D" if "D" in (x, y) else "M"
            entries.append(Entry(st, "", git_path=f[8]))
        elif kind == "2":
            f = t.split(" ", RENAME_FIELDS - 1)
            orig = os.fsdecode(toks[i]) if i < len(toks) else ""
            i += 1
            if len(f) < RENAME_FIELDS or not f[2].startswith("N"):
                continue
            st = "D" if f[1][1] == "D" else ("R" if f[8].startswith("R") else "A")
            if st == "D":
                # renamed in the index, then deleted: the HEAD file is gone
                entries.append(Entry("D", "", git_path=orig))
            else:
                entries.append(Entry(st, "", git_path=f[9], git_orig=orig))
        elif kind == "u":
            f = t.split(" ", UNMERGED_FIELDS - 1)
            if len(f) >= UNMERGED_FIELDS:
                entries.append(Entry("U", "", git_path=f[10]))
        elif kind == "?":
            entries.append(Entry("??", "", git_path=t[2:]))
    return entries


def parse_numstat(out: bytes) -> dict[str, tuple[int | None, int | None]]:
    """git path -> (added, removed) of `diff-index -z --numstat` output (None, None: binary).
    Renames keyed by the new path."""
    res: dict[str, tuple[int | None, int | None]] = {}
    toks = out.split(b"\0")
    i = 0
    while i < len(toks):
        t = os.fsdecode(toks[i])
        i += 1
        if not t:
            continue
        parts = t.split("\t", NUMSTAT_FIELDS - 1)
        if len(parts) < NUMSTAT_FIELDS:
            continue
        a, d, path = parts
        if path == "":  # rename: "<a>\t<d>\t" NUL src NUL dst NUL
            path = os.fsdecode(toks[i + 1]) if i + 1 < len(toks) else ""
            i += 2
        counts = (int(a), int(d)) if a.isdigit() and d.isdigit() else (None, None)
        res[path] = counts
    return res


class StatusMixin:
    """GitRepo's status methods (GitRepo supplies run, guard, prefix and the path rules)."""

    def _pathspec(self) -> list[str]:
        return ["--", self.prefix.rstrip("/")] if self.prefix else []

    def _raw_status(self) -> list[Entry]:
        out = self.run(["status", "--porcelain=v2", "-z", "--untracked-files=all", "--ignore-submodules=all",
                        "--renames", *self._pathspec()], timeout=STATUS_TIMEOUT)
        out_entries = []
        for e in parse_status(out):
            rel = self._rel_of_git(e.git_path)
            if rel is None:
                continue
            e.path = rel
            if e.git_orig is not None:
                orig = self._rel_of_git(e.git_orig)
                if orig is None:
                    # the HEAD side is outside the root or not allowed: never shown, not compared
                    e.status, e.git_orig, e.whole = "A", None, True
                else:
                    e.orig = orig
            out_entries.append(e)
        return out_entries

    def _numstat(self) -> dict[str, tuple[int | None, int | None]]:
        """git path -> (added, removed) against HEAD (None, None: binary). Renames keyed by the new path."""
        return parse_numstat(self.run(["diff-index", "-z", "--numstat", "-M", "--no-ext-diff", "--no-textconv",
                                       "--ignore-submodules=all", "HEAD", *self._pathspec()],
                                      timeout=STATUS_TIMEOUT))

    def _count_lines(self, rel: str) -> tuple[int | None, bool]:
        """(lines, binary) of a file on disk read through the guard."""
        try:
            r, st = self.guard.resolve_file(rel)
            if st.st_size > CONTENT_MAX:
                return None, False
            with open(r.real, "rb") as f:
                data = f.read(CONTENT_MAX + 1)
        except (PathError, OSError):
            return None, False
        if looks_binary(data):
            return None, True
        return line_count(data), False

    def status(self) -> dict:
        with self._status_lock:
            now = time.monotonic()
            if self._status_cache and now - self._status_cache[0] < STATUS_CACHE_S:
                return self._status_cache[1]
            res = self._status()
            self._status_cache = (time.monotonic(), res)
            return res

    def _status(self) -> dict:
        head = self.head()
        entries = self._raw_cached()
        numstat = self._numstat() if head and entries else {}
        files: list[dict] = []
        truncated = len(entries) > STATUS_MAX_ENTRIES
        with self.guard.cached_listings():
            self._collect(entries[:STATUS_MAX_ENTRIES], numstat, files)
        files.sort(key=lambda f: (-(f["mtime"] or 0), f["path"]))
        return {"head": head[:12] if head else None, "branch": self.branch(), "prefix": self.prefix,
                "files": files, "truncated": truncated}

    def _collect(self, entries: list[Entry], numstat: dict, files: list[dict]) -> None:
        counted = 0
        for e in entries:
            item: dict = {"path": e.path, "status": e.status, "origPath": e.orig,
                          "added": None, "removed": None, "binary": False,
                          "kind": None, "mtime": None, "size": None}
            if e.status != "D":
                vis = self._visible(e.path)
                if vis is False or vis is None:
                    continue  # hidden (symlink out of the root, denied on-disk spelling) or gone meanwhile
                rel, st = vis
                item["path"] = rel
                item["kind"] = kind_of(os.path.basename(rel), os.path.join(self.guard.root, *rel.split("/")))
                item["mtime"] = st.st_mtime_ns / 1e9
                item["size"] = st.st_size
            else:
                item["kind"] = kind_of(os.path.basename(e.path))
            if e.status == "??" or (e.status == "A" and (e.whole or e.git_path not in numstat)):
                # not in HEAD: every line is new
                if counted < COUNT_MAX_FILES:
                    counted += 1
                    n, binary = self._count_lines(e.path)
                    item.update(added=n, removed=0 if n is not None else None, binary=binary)
            elif e.git_path in numstat:
                a, d = numstat[e.git_path]
                item.update(added=a, removed=d, binary=a is None)
            files.append(item)

    def _raw_cached(self) -> list[Entry]:
        with self._raw_lock:
            now = time.monotonic()
            if self._raw_cache is None or now - self._raw_cache[0] >= STATUS_CACHE_S:
                self._raw_cache = (now, self._raw_status())
            return self._raw_cache[1]

    def _entry_for(self, rel: str) -> Entry | None:
        for e in self._raw_cached():
            if e.path == rel:
                return e
        return None
