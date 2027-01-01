"""What git tracks in ignore-list folders: a built-in entry never hides a file git tracks
(tracked_keep), and Hiding.refresh_tracked (HidingTracked) installs that keep set into the guard."""

from __future__ import annotations

import fnmatch
import logging
import os
import re
import time

from ..fs.pathnames import fold, nfc
from ..git.constants import OUTPUT_MAX
from .limits import TRACKED_EVERY_S, TRACKED_MAX, TRACKED_TIMEOUT

log = logging.getLogger("deltadeck")


def _glob_escape(text: str) -> str:
    return re.sub(r"([*?\[\\])", r"\\\1", text)


def tracked_keep(repo, entries) -> dict[str, str]:
    """The paths built-in entries must not hide because git tracks them: for each tracked file
    below the root, every path from its first component matching an entry down to the file
    (a/build/x/y.png keeps a/build, a/build/x and a/build/x/y.png). folded path -> spelling (NFC).
    One `git ls-files` whose pathspecs only list the matching files; at most TRACKED_MAX paths.
    Raises GitError or OSError (a failed or timed-out query)."""
    pats = sorted(set(entries))
    if not pats:
        return {}
    pre = _glob_escape(repo.prefix)
    specs = [s for p in pats for s in (f":(glob,icase){pre}**/{p}", f":(glob,icase){pre}**/{p}/**")]
    env = repo._env(repo._repo_overrides())
    env.pop("GIT_LITERAL_PATHSPECS", None)  # the specs above are ours, with glob magic
    rc, out, err = repo._call(["ls-files", "-z", "--cached", "--", *specs], env,
                              timeout=TRACKED_TIMEOUT, limit=OUTPUT_MAX)
    if rc != 0:
        raise OSError(f"git ls-files failed: {os.fsdecode(err[:200]).strip()}")
    rx = re.compile("|".join(f"(?:{fnmatch.translate(p)})" for p in pats))
    keep: dict[str, str] = {}
    prefix = repo.prefix
    for raw in out.split(b"\0"):
        path = os.fsdecode(raw)
        if not raw or not path.startswith(prefix):
            continue
        comps = nfc(path[len(prefix):]).split("/")
        folded = [fold(c) for c in comps]
        first = next((i for i, c in enumerate(folded) if rx.match(c)), None)
        if first is None:
            continue
        cur = "/".join(comps[:first])
        fcur = "/".join(folded[:first])
        for c, fc in zip(comps[first:], folded[first:]):
            cur = f"{cur}/{c}" if cur else c
            fcur = f"{fcur}/{fc}" if fcur else fc
            if fcur in keep:
                continue
            if len(keep) >= TRACKED_MAX:
                log.warning("git tracks more than %d files in ignore-list folders; the rest stay hidden "
                            "(show them in Hidden files)", TRACKED_MAX)
                return keep
            keep[fcur] = cur
    return keep


def topmost(paths) -> list[str]:
    """The paths that have no ancestor among them."""
    s = set(paths)
    out = []
    for p in s:
        i = p.find("/")
        while i != -1 and p[:i] not in s:
            i = p.find("/", i + 1)
        if i == -1:
            out.append(p)
    return sorted(out)


class HidingTracked:
    """Hiding's tracked keep set (state in Hiding.__init__: _tracked, _tracked_lock, _tracked_at,
    _tracked_failing)."""

    def refresh_tracked(self, force: bool = False) -> list[str] | None:
        """Ask git which files it tracks in ignore-list folders (at most once per TRACKED_EVERY_S
        unless forced) and install the keep set. Returns the topmost paths whose keep changed (for
        the store to rescan; Store.refresh_ignored calls this, then takes its scan lock), else
        None. A failed query keeps the previous set."""
        repo_fn = self.ignored.repo_fn if self.ignored is not None else None
        with self._tracked_lock:
            now = time.monotonic()
            if not force and self._tracked_at is not None and now - self._tracked_at < TRACKED_EVERY_S:
                return None
            self._tracked_at = now
            repo = repo_fn() if repo_fn is not None else None
            if repo is None:
                new: dict[str, str] = {}
            else:
                try:
                    new = tracked_keep(repo, self.guard.builtin)
                except Exception as e:  # noqa: BLE001 - GitError, timeout, OSError: keep what we had
                    if not self._tracked_failing:
                        log.warning("git: could not list tracked files in ignore-list folders (%s); "
                                    "trying again at the next pass", e)
                    self._tracked_failing = True
                    return None
                self._tracked_failing = False
            old = self._tracked
            if new.keys() == old.keys():
                return None
            self._tracked = new
            self.guard.set_keep(new.keys())
            return topmost(new.get(k) or old[k] for k in new.keys() ^ old.keys())
