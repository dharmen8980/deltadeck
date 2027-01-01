"""Hidden files: what git ignores below the root (GitIgnored) and the topmost hidden items of the
tree (HiddenEntry, listed by the Hidden files dialog; listing.py lists inside hidden folders).

Every path gets one verdict (PathGuard.classify): visible, partial (a folder an ignore-list entry,
a leading "." or git would hide, kept visible because it holds a tracked or shown path; its other children stay
hidden) or hidden. A hidden item has a reason: "deny" (the deny list: protected, shown on request
only, read-only but for an existing .env file), "ignore" (the viewer's ignore list), "user" (a pattern or a per-path hide choice of
this folder, hiding/update.py), "dot" (its name starts with "."; only while the folder hides dotfiles) or
"git" (git ignores it and does not track it; only while the folder hides git-ignored files).
Hidden folders are never walked, stat'ed or indexed; their children are listed only when asked for. `.git`, `.deltadeck-tmp-*` and the data dir are never listed ("never")."""

from __future__ import annotations

import logging
import os
import threading
import time
from collections.abc import Callable
from dataclasses import dataclass
from typing import TYPE_CHECKING

from ..fs.filetypes import ext_of, kind_of
from ..fs.pathnames import nfc
from ..git.process import GitError
from .limits import IGNORED_TIMEOUT, LISTING_EVERY_S, SCOPED_TIMEOUT

if TYPE_CHECKING:
    from ..fs.guard import PathGuard
    from ..git.repo import GitRepo

log = logging.getLogger("deltadeck")


def item_json(out: dict, rule: str | None, extra: bool, choice: str | None) -> dict:
    """A hidden item's JSON (HiddenEntry, a Hidden files row): out ("path", "name", "dir", ...) plus
    the rule, extra and choice when set, and a file's kind and ext."""
    if rule is not None:
        out["rule"] = rule
    if extra:
        out["extra"] = True
    if choice is not None:
        out["choice"] = choice
    if not out["dir"]:
        out["kind"] = kind_of(out["name"])
        out["ext"] = ext_of(out["name"])
    return out


@dataclass(frozen=True)
class HiddenEntry:
    path: str
    name: str
    dir: bool
    reason: str
    rule: str | None = None  # the user pattern or ignore entry hiding this very item
    extra: bool = False  # rule is an --ignore pattern
    choice: str | None = None  # "hide": the folder's per-path choice hides it

    def to_json(self) -> dict:
        return item_json({"path": self.path, "name": self.name, "dir": self.dir, "reason": self.reason},
                         self.rule, self.extra, self.choice)


class GitIgnored:
    """Paths git ignores below the root (root-relative, NFC, topmost only; a directory stands for
    everything below it): the last known answer. Kept up to date whether or not they are hidden
    (Hidden files lists them, the tree dims the visible ones): at startup, at each backstop pass,
    on a .gitignore change and for new paths. enabled is the folder's hide_git: only then does the
    store hide them (the default shows them). Empty when git is off or missing, the query failed
    or timed out, or the root itself is ignored."""

    def __init__(self, repo_fn: Callable[[], GitRepo | None], guard: PathGuard | None = None, *,
                 enabled: bool = False):
        self.repo_fn = repo_fn  # GitLink.repo: never raises
        self.guard = guard
        self.enabled = enabled
        self.paths: frozenset[str] = frozenset()  # swapped whole: readers need no lock
        self._lock = threading.Lock()  # one git query at a time (held while git runs)
        self._state_lock = threading.Lock()  # enabled flips: never held while git runs
        self._failing = False
        self._root_ignored = False
        self._listed_at: float | None = None  # monotonic time of the last query (refresh_for_listing)

    # --- lookups ------------------------------------------------------------
    def contains(self, rel: str) -> bool:
        """rel itself is ignored (the walker: its ancestors were pruned already)."""
        paths = self.paths
        return bool(paths) and nfc(rel) in paths

    def covers(self, rel: str) -> bool:
        """rel or one of its ancestors is ignored."""
        paths = self.paths
        if not paths or not rel:
            return False
        rel = nfc(rel)
        return rel in paths or _below_any(rel, paths)

    def is_rule_path(self, rel: str) -> bool:
        """A file whose change may change what git ignores."""
        if rel.rpartition("/")[2] == ".gitignore":
            return True
        if rel == ".git/info/exclude":
            repo = self.repo_fn()
            return repo is not None and repo.prefix == ""
        return False

    # --- queries ------------------------------------------------------------
    def _query(self, repo: GitRepo, specs: list[str], timeout: float) -> set[str] | None:
        """Root-relative ignored paths for these pathspecs; None if the root itself is ignored."""
        out = repo.run(["--literal-pathspecs", "ls-files", "-z", "--others", "--ignored", "--exclude-standard",
                        "--directory", "--", *specs], timeout=timeout)
        prefix = repo.prefix
        listed = {os.fsdecode(raw) for raw in out.split(b"\0") if raw}
        # A folder git lists together with files below it is not ignored itself (git does that
        # for a folder whose untracked files are all ignored): only those files are.
        has_below: set[str] = set()
        for p in listed:
            i = p.find("/")
            while 0 <= i < len(p) - 1:
                has_below.add(p[:i + 1])
                i = p.find("/", i + 1)
        found: set[str] = set()
        for p in listed:
            if p in has_below:
                continue
            if prefix and prefix.startswith(p if p.endswith("/") else p + "/"):
                return None  # the root or one of its ancestors is ignored
            if not p.startswith(prefix):
                continue
            rel = nfc(p[len(prefix):].rstrip("/"))
            if not rel or any(c in ("", ".", "..") for c in rel.split("/")):
                continue
            if self.guard is not None and any(self.guard.is_always_hidden(c) for c in rel.split("/")):
                continue
            found.add(rel)
        return {p for p in found if not _below_any(p, found)}

    def _failed(self, e: Exception) -> None:
        if not self._failing:
            log.warning("git: could not list ignored files (%s); showing them until the next try", e)
        self._failing = True

    def refresh(self) -> set[str]:
        """Full query; swaps self.paths. Returns the paths that became or stopped being ignored
        (while enabled they need a rescan; either way the tree's dimmed items change)."""
        with self._lock:
            return self._refresh_locked()

    def _refresh_locked(self) -> set[str]:
        self._listed_at = time.monotonic()
        repo = self.repo_fn()
        if repo is None:
            return set()
        specs = [repo.prefix.rstrip("/")] if repo.prefix else []
        try:
            found = self._query(repo, specs, IGNORED_TIMEOUT)
        except (GitError, OSError) as e:
            self._failed(e)
            return set()
        self._failing = False
        if found is None:
            if not self._root_ignored:
                log.info("git: the folder itself is ignored by git; git hides nothing in it")
            self._root_ignored = True
            found = set()
        else:
            self._root_ignored = False
        new = frozenset(found)
        changed = set(new ^ self.paths)
        self.paths = new
        return changed

    def refresh_for_listing(self, force: bool = False) -> set[str]:
        """The Hidden files dialog: a full query (like refresh), at most once per LISTING_EVERY_S
        unless forced. Returns the changed paths."""
        with self._lock:
            last = self._listed_at
            if not force and last is not None and time.monotonic() - last < LISTING_EVERY_S:
                return set()
            return self._refresh_locked()

    def set_enabled(self, on: bool, refresh: bool = True) -> set[str]:
        """Turn git hiding on (asks git unless refresh=False: the caller just did) or off (the
        paths are kept for listing); returns the paths that became or stopped being hidden. Does
        not wait for a git query running meanwhile unless it asks git itself (an update must not)."""
        with self._state_lock:
            if on == self.enabled:
                return set()
            self.enabled = on
            old = self.paths
            if not on or not refresh:
                return set(old)
        with self._lock:
            self._refresh_locked()
        return set(old | self.paths)

    def refresh_paths(self, rels) -> None:
        """Scoped query for paths not seen yet (a new folder is classified before it is walked)."""
        rels = [r for r in rels if r]
        if not rels:
            return
        with self._lock:
            if self._root_ignored:
                return
            repo = self.repo_fn()
            if repo is None:
                return
            try:
                found = self._query(repo, [repo.prefix + r for r in rels], SCOPED_TIMEOUT)
            except (GitError, OSError) as e:
                self._failed(e)
                return
            if found is None:
                return
            queried = [nfc(r) for r in rels]
            keep = {p for p in self.paths if not any(p == q or p.startswith(q + "/") for q in queried)}
            keep |= found
            self.paths = frozenset(p for p in keep if not _below_any(p, keep))


def _below_any(p: str, paths) -> bool:
    i = p.find("/")
    while i != -1:
        if p[:i] in paths:
            return True
        i = p.find("/", i + 1)
    return False
