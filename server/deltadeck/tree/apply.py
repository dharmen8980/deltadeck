"""Committing rescans to the tree (TreeApplier): rescan scopes, diff them against the tree with
rename inference, and install the result under the state lock."""

from __future__ import annotations

import os
import posixpath

from ..hiding import SCOPED_MAX
from .apply_steps import Found, file_diff, infer_renames
from .entries import KIND_CACHE_MAX, Change
from .scopes import minimal_scopes, scope_test


class TreeApplier:
    """Store's writes: every change to the tree goes through _apply_scopes_locked (scan lock held)."""

    def apply_scopes(self, scopes, renames=None) -> Change | None:
        """Rescan the given root-relative scopes ('' = everything), commit, return the diff.

        renames: optional known (from, to) moves (files or folder prefixes), used before the
        size/mtime inference so explicit moves are always reported as renames. New paths are put
        to git before the scan lock is taken."""
        scopes = list(scopes)
        changed = self._classify_new(scopes)
        with self._scan_lock:
            return self._apply_scopes_locked(scopes, renames, refreshed=True, git_changed=changed)

    def mutate(self, fn):
        """Run fn() -> (result, scopes, renames) while holding the scan lock (so the watcher and
        reconcile cannot observe a half-done mutation), then commit those scopes. Returns
        (result, Change | None). A later watcher rescan of the same paths finds no diff."""
        with self._scan_lock:
            result, scopes, renames = fn()
            ch = self._apply_scopes_locked(scopes, renames) if scopes else None
            return result, ch

    def _commit_sigs(self, sigs) -> None:
        """Record directory sigs (state lock held); only for directories still in the tree."""
        for d, sig in sigs.items():
            if d == "" or d in self.dirs:
                self._dir_sigs[d] = sig

    def _record_sigs(self, sigs) -> None:
        """_commit_sigs under the state lock, when there are any."""
        if sigs:
            with self._state_lock:
                self._commit_sigs(sigs)

    def _classify_new(self, scopes) -> set[str]:
        """Ask git about paths the tree has not seen yet, so a new ignored folder (a build's
        output) is hidden (or, while git-ignored files are shown, dimmed) before it is walked. A
        git failure just shows them. Returns the paths whose answer changed when more than
        SCOPED_MAX new paths made it one full query (else set())."""
        ig = self.ignored
        if ig is None:
            return set()
        reason = self.guard.name_reason
        unknown = [s for s in scopes if s and s not in self.entries and s not in self.dirs
                   and s not in self.hidden and reason(s.rpartition("/")[2]) is None and not self.in_hidden_dir(s)]
        if not unknown:
            return set()
        if len(unknown) > SCOPED_MAX:
            return ig.refresh()
        ig.refresh_paths(minimal_scopes(unknown))
        return set()

    def _apply_scopes_locked(self, scopes, renames=None, sigs=None, listed=None,
                             refreshed: bool = False, git_changed=()) -> Change | None:
        """sigs: directory sigs to record as well (a directory pass's re-listed directories), also
        when nothing changed. listed: (dirs, files, links, hidden) from a directory pass that listed
        those directories' own entries (not their subdirectories): their direct files and hidden
        items are replaced by these, as if each had been a scope. refreshed: git was just asked
        about every path (refresh_ignored); git_changed: the paths its answer changed for (while
        git-ignored files are hidden they are rescanned; a visible one changes the dimmed items)."""
        scopes = list(scopes)
        if not refreshed:
            git_changed = {*git_changed, *self._classify_new(scopes)}
        marks = False
        if git_changed:
            with self._state_lock:
                marks = any(self._known(p) for p in git_changed)
            ig = self.ignored
            if ig is not None and ig.enabled:
                scopes += git_changed
        ch = self._apply_scopes_inner(scopes, renames, sigs, listed)
        if not marks:
            return ch
        with self._state_lock:
            if ch is None:
                self.version += 1
                ch = Change(version=self.version)
            ch.ignored_changed = True
        return ch

    def _apply_scopes_inner(self, scopes, renames, sigs, listed) -> Change | None:
        if not scopes and not listed:
            self._record_sigs(sigs)
            return None
        memo: dict = {}
        shallow: set[str] = set(listed[0]) if listed else set()
        found = self._rescan(self._expand_scopes(scopes, shallow, memo), listed, memo)
        if not found.used and not shallow:
            self._record_sigs(sigs)
            return None
        test = scope_test(found.used) if found.used else (lambda p: False)
        with self._state_lock:
            return self._commit(found, shallow, test, renames, sigs)

    def _expand_scopes(self, scopes, shallow, memo) -> list[str]:
        """scopes plus the in-root links whose target they (or a listed directory) hold and the
        entries spelled otherwise than a reported path (a case-only rename), minimal."""
        with self._state_lock:
            if self._links:
                test = scope_test(minimal_scopes(scopes))
                scopes += [link for link, target in self._links.items()
                           if test(target) or (shallow and posixpath.dirname(target) in shallow)]
        scopes += [sp for sc in scopes if sc and (sp := self._spelling(sc, memo)) is not None and sp != sc]
        return minimal_scopes(scopes)

    def _rescan(self, scopes, listed, memo) -> Found:
        """Scan each scope, and make sure existing ancestor dirs are known (missed dir events)."""
        found = Found(listed)
        checked: set[str] = set()
        for scope in scopes:
            res = self._scan_scope(scope, memo)
            if res is None:
                continue
            found.add(scope, res)
            parent = posixpath.dirname(scope)
            while parent and parent not in checked:
                checked.add(parent)
                if self._spelling(parent, memo) == parent and os.path.isdir(self._abs(parent)):
                    found.dirs.add(parent)
                parent = posixpath.dirname(parent)
        return found

    def _old_state(self, used, shallow, test) -> tuple[dict, set[str]]:
        """The tree's files and dirs that the rescan replaces (state lock held)."""
        if shallow:
            return ({p: e for p, e in self.entries.items() if test(p) or p.rpartition("/")[0] in shallow},
                    {d for d in self.dirs if test(d)})
        if "" in used or any(s in self.dirs for s in used):
            return {p: e for p, e in self.entries.items() if test(p)}, {d for d in self.dirs if test(d)}
        # only file paths (or new names): nothing known lies below them
        return {s: self.entries[s] for s in used if s in self.entries}, set()

    def _commit(self, found: Found, shallow, test, renames, sigs) -> Change | None:
        """Diff what the rescan found against the tree and install it (state lock held)."""
        old_files, old_dirs = self._old_state(found.used, shallow, test)
        new_files, new_dirs = found.files, found.dirs
        ancestors = {d for d in new_dirs if not test(d)}
        old_hidden = {p: h for p, h in self.hidden.items()
                      if test(p) or (shallow and p.rpartition("/")[0] in shallow)}
        ch = Change()
        ch.hidden_changed = old_hidden != found.hidden
        deleted, added, ch.modified = file_diff(old_files, new_files)
        moved = infer_renames(old_files, new_files, deleted, added, ch.modified, renames)
        ch.renames = moved.pairs
        ch.added = sorted(p for p in added if p not in moved.targets)
        ch.deleted = sorted(p for p in deleted if p not in moved.sources)
        ch.dirs_changed = old_dirs != (new_dirs - ancestors) or not ancestors <= self.dirs
        if ch.empty():
            self._commit_sigs({**found.sigs, **(sigs or {})})
            return None
        self._install(found, old_files, old_dirs, old_hidden)
        self._commit_sigs({**found.sigs, **(sigs or {})})
        self.version += 1
        ch.version = self.version
        if len(self._kind_cache) > KIND_CACHE_MAX:
            self._kind_cache.clear()
        return ch

    def _install(self, found: Found, old_files, old_dirs, old_hidden) -> None:
        """Replace the old items with the new ones (state lock held)."""
        for p in old_hidden:
            del self.hidden[p]
        self.hidden.update(found.hidden)
        for p in old_files:
            if p not in found.files:
                del self.entries[p]
        self.entries.update(found.files)
        for p in old_files:
            self._links.pop(p, None)
        self._links.update(found.links)
        for d in old_dirs:
            self._dir_sigs.pop(d, None)
        self.dirs -= old_dirs
        self.dirs |= found.dirs
