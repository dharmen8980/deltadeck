"""The backstop passes that deltadeck.reconcile schedules (TreeBackstop). A directory pass stats only
the known directories and re-lists those whose (mtime, ctime, inode) changed: that catches entries
created, deleted or renamed anywhere, not a file edited in place (a write leaves its directory
alone). A full pass stats every file, for edits the watcher missed (network volumes, a dead
watcher). Both walk the disk without holding the scan lock, then rescan under it only what differs."""

from __future__ import annotations

import os
import stat as stat_mod

from ..hiding import HiddenEntry
from .entries import Cancelled, Change, Entry
from .verdicts import INSIDE


class TreeBackstop:
    """Store's startup scan and its directory and full passes."""

    def full_scan(self) -> Change | None:
        """Rescan everything under the scan lock (startup)."""
        return self.apply_scopes([""])

    def quick_check(self, pace=None) -> Change | None:
        """Directory pass: stat every known directory (no lock held) and re-list, under the scan
        lock, those whose sig changed: their files are stat'ed again, new subdirectories scanned and
        vanished ones dropped. Catches entries created, deleted or renamed anywhere; not a file
        edited in place, which leaves its directory's mtime alone (the watcher or a full pass).
        None if nothing changed or the pass was cancelled (pace raised Cancelled)."""
        with self._state_lock:
            sigs = dict(self._dir_sigs)
            dirs = ["", *self.dirs]
        changed = []
        try:
            self._stat_dirs(dirs, sigs, changed, pace)
        except Cancelled:
            return None
        if not changed:
            return None
        with self._scan_lock:
            return self._relist_locked(changed)

    def _stat_dirs(self, dirs, sigs, changed, pace) -> None:
        for d in dirs:
            old = sigs.get(d)
            if old is None:
                changed.append(d)  # never listed, or too fresh to trust when it was
                continue
            try:
                st = os.lstat(self._abs(d))
            except OSError:
                changed.append(d)
                continue
            if not stat_mod.S_ISDIR(st.st_mode) or (st.st_mtime_ns, st.st_ctime_ns, st.st_ino) != old:
                changed.append(d)
            if pace is not None:
                pace()

    def _relist_locked(self, changed: list[str]) -> Change | None:
        """List each changed directory once (its own entries, with the walker's rules), compare
        its subdirectories with the known ones: new and vanished ones become scopes, the rest stay
        as they are; its files are replaced by the listing in one go."""
        with self._state_lock:
            known_dirs: dict[str, set[str]] = {}
            for d in self.dirs:
                known_dirs.setdefault(d.rpartition("/")[0], set()).add(d)
        memo: dict = {}
        scopes: list[str] = []
        listed: list[str] = []
        files: dict[str, Entry] = {}
        links: dict[str, str] = {}
        sigs: dict[str, tuple | None] = {}
        hidden: dict[str, HiddenEntry] = {}
        git, rules = self.git_fn(), self.guard.rules
        for d in changed:
            dabs = self._abs(d)
            try:
                st = os.lstat(dabs)
            except OSError:
                st = None
            if st is None or not stat_mod.S_ISDIR(st.st_mode) or self._spelling(d, memo) != d:
                scopes.append(d)  # gone, replaced by a file or renamed (case only): rescan it whole
                continue
            inherited = self._ctx(d, memo, git, rules)
            if inherited is INSIDE:
                scopes.append(d)  # hidden now (rules changed meanwhile): rescan it whole
                continue
            subdirs: set[str] = set()
            self._walk(dabs, d, files, subdirs, links, sigs, recursive=False, hidden_out=hidden,
                       inherited=inherited)
            listed.append(d)
            scopes += subdirs ^ known_dirs.get(d, set())
        if not scopes and not listed:
            self._record_sigs(sigs)
            return None
        return self._apply_scopes_locked(scopes, sigs=sigs, listed=(listed, files, links, hidden))

    def sweep(self, pace=None) -> Change | None:
        """Full pass: walk and stat the whole tree without holding the scan lock (paced), then
        rescan under the lock only the paths whose state differs from the tree, so a watcher batch
        or an edit is never blocked for the length of a walk. None if nothing changed or the pass
        was cancelled (pace raised Cancelled)."""
        files: dict[str, Entry] = {}
        dirs: set[str] = set()
        links: dict[str, str] = {}
        sigs: dict[str, tuple | None] = {}
        hidden: dict[str, HiddenEntry] = {}
        try:
            self._walk(self.root, "", files, dirs, links, sigs, pace=pace, hidden_out=hidden)
        except Cancelled:
            return None
        with self._state_lock:
            entries = self.entries
            cand = [p for p, e in files.items() if (o := entries.get(p)) is None or o.sig != e.sig]
            cand += [p for p in entries if p not in files]
            cand += [d for d in dirs if d not in self.dirs]
            cand += [d for d in self.dirs if d not in dirs]
            cand += [p for p, t in links.items() if self._links.get(p) != t]
            cand += [p for p, h in hidden.items() if self.hidden.get(p) != h]
            cand += [p for p in self.hidden if p not in hidden]
        del files
        with self._scan_lock:
            if cand:
                return self._apply_scopes_locked(cand, sigs=sigs)
            self._record_sigs(sigs)
            return None
