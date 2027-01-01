"""Scanning the disk (TreeScanner): the walker that lists everything visible below a directory,
judged by PathGuard.classify, the on-disk spelling of a path, and the state of one scope."""

from __future__ import annotations

import os
import posixpath
import stat as stat_mod
import time

from ..fs.filetypes import ext_of, kind_of
from ..fs.pathnames import fold, fold_rel
from ..fs.verdict import Verdict
from ..hiding import HiddenEntry
from .entries import Entry, dir_sig
from .verdicts import INSIDE


class TreeScanner:
    """Store's disk reads. None of them takes a lock or changes the tree (except _kind_cache)."""

    def _entry(self, rel: str, abs_path: str, st: os.stat_result) -> Entry:
        name = posixpath.basename(rel)
        key = (rel, st.st_size, st.st_mtime_ns)
        kind = self._kind_cache.get(key)
        if kind is None:
            kind = kind_of(name, abs_path)
            self._kind_cache[key] = kind
        return Entry(rel, name, st.st_size, st.st_mtime_ns, kind, ext_of(name))

    def _abs(self, rel: str) -> str:
        return os.path.join(self.root, *rel.split("/")) if rel else self.root

    def _walk(self, start_abs: str, start_rel: str, files: dict, dirs: set, links: dict, sigs: dict,
              pace=None, recursive: bool = True, hidden_out: dict | None = None, inherited=None) -> None:
        """Everything visible below start_abs (start_rel: its root-relative path, '' for the root;
        inherited: what it passes to its children, TreeVerdicts._ctx), judged by PathGuard.classify:
        files -> Entry, dirs, in-root file symlinks -> target, and each listed directory's dir_sig
        (taken before listing it, so a change made while listing shows next time). Entries whose
        size and mtime did not change are reused. recursive=False: only start_abs's own entries
        (its subdirectories go to dirs, unlisted). hidden_out: the hidden items met (HiddenEntry;
        never descended nor stat'ed)."""
        guard = self.guard
        name_reason = guard.name_reason
        classify = guard.classify
        entries = self.entries
        gi = self.git_fn()
        rules = guard.rules
        user_rules = bool(rules.user.rules)
        choice_dirs = rules.choice_dirs
        dot = rules.dot
        folded = user_rules or bool(rules.show or rules.hide or rules.tracked)  # classify wants fold(drel)
        if hidden_out is None:
            hidden_out = {}
        now = time.time_ns()
        stack = [(start_abs, start_rel, inherited, fold_rel(start_rel) if folded and start_rel else "")]
        while stack:
            dabs, drel, inh, fdrel = stack.pop()
            try:
                st = os.lstat(dabs)
                it = os.scandir(dabs)
            except OSError:
                continue
            sigs[drel] = dir_sig(st, now)
            prefix = drel + "/" if drel else ""
            plain = inh is None and not user_rules and not (choice_dirs and fdrel in choice_dirs)
            with it:
                for de in it:
                    name = de.name
                    rel = prefix + name
                    if (plain and not (dot and name[0] == ".") and name_reason(name) is None
                            and not (gi is not None and gi(rel))):
                        v = None  # visible: the walker's hot path
                    else:
                        v = classify(rel, name, inh, gi, rules=rules, fparent=fdrel if folded else None)
                        if v.kind == "never":
                            continue
                        if v.kind == "hidden":
                            if not de.is_symlink() and not (guard.excluded and guard.is_excluded(de.path)):
                                self._hide(hidden_out, rel, name, de, v)
                            continue
                    try:
                        is_dir = de.is_dir()
                    except OSError:
                        is_dir = False
                    if is_dir:
                        if de.is_symlink():
                            continue  # symlinked directories are never descended
                        if guard.excluded and guard.is_excluded(de.path):
                            continue
                        dirs.add(rel)
                        if recursive:
                            child = (v.reason, v.rule) if v is not None and v.kind == "partial" else None
                            fchild = (f"{fdrel}/{fold(name)}" if fdrel else fold(name)) if folded else ""
                            stack.append((de.path, rel, child, fchild))
                        continue
                    if de.is_symlink():
                        fst = guard.file_ok(de.path)
                        if fst is None:
                            continue
                        links[rel] = guard.rel_of(os.path.realpath(de.path))
                    else:
                        try:
                            fst = de.stat(follow_symlinks=False)
                        except OSError:
                            continue
                        if not stat_mod.S_ISREG(fst.st_mode):
                            continue
                    old = entries.get(rel)
                    if old is not None and old.size == fst.st_size and old.mtime_ns == fst.st_mtime_ns:
                        files[rel] = old
                    else:
                        files[rel] = self._entry(rel, de.path, fst)
                    if pace is not None:
                        pace()

    def _hide(self, out: dict, rel: str, name: str, de, v: Verdict) -> None:
        try:
            is_dir = de.is_dir(follow_symlinks=False)
            if not is_dir and not de.is_file(follow_symlinks=False):
                return  # a fifo, socket or device
        except OSError:
            return
        out[rel] = self._hidden_entry(rel, name, is_dir, v)

    def _hidden_entry(self, rel: str, name: str, is_dir: bool, v: Verdict) -> HiddenEntry:
        extra = v.reason == "ignore" and self.guard.is_extra(v.rule)
        return HiddenEntry(rel, name, is_dir, v.reason, v.rule, extra, v.choice)

    def _spelling(self, rel: str, memo: dict) -> str | None:
        """How rel is spelled on disk: rel itself, a variant (case, Unicode normalisation) if only
        that exists, or None. On a case-insensitive volume (APFS, HFS+) stat and lexists accept any
        spelling, so after a case-only rename (a.md -> A.md, Docs -> docs) the old spelling would
        look alive; each component must be an entry of its parent's listing. memo: per batch, so
        each directory is listed once."""
        if not rel:
            return ""
        hit = memo.get(rel, False)
        if hit is not False:
            return hit
        parent, _, name = rel.rpartition("/")
        real_parent = self._spelling(parent, memo) if parent else ""
        out = None
        if real_parent is not None:
            key = ("ls", real_parent)
            names = memo.get(key, False)
            if names is False:
                try:
                    names = set(os.listdir(self._abs(real_parent)))
                except OSError:
                    names = None
                memo[key] = names
            if names is not None:
                if name in names:
                    out = name
                else:
                    fkey = ("fold", real_parent)
                    folded = memo.get(fkey)
                    if folded is None:
                        folded = memo[fkey] = {}
                        for n in names:
                            folded.setdefault(fold(n), []).append(n)
                    cands = folded.get(fold(name), ())
                    out = cands[0] if len(cands) == 1 else None
            if out is not None and real_parent:
                out = real_parent + "/" + out
        memo[rel] = out
        return out

    def _scan_scope(self, scope: str, memo: dict | None = None):
        """Current on-disk state under scope as (files, dirs, links, dir sigs, hidden items), or
        None if the scope must be ignored (inside a hidden folder). A scope not spelled like its
        directory entry counts as gone. A hidden scope yields only its own hidden item. memo:
        shared by the scopes of one batch (listings, parent checks)."""
        files: dict[str, Entry] = {}
        dirs: set[str] = set()
        links: dict[str, str] = {}
        sigs: dict[str, tuple | None] = {}
        hidden_out: dict[str, HiddenEntry] = {}
        if scope:
            memo = {} if memo is None else memo
            guard = self.guard
            git, rules = self.git_fn(), guard.rules
            parent_rel, _, name = scope.rpartition("/")
            if any(c in ("", ".", "..") for c in scope.split("/")):
                return None
            inherited = self._ctx(parent_rel, memo, git, rules)
            if inherited is INSIDE:
                return None
            abs_path = self._abs(scope)
            if guard.excluded and guard.is_excluded(abs_path):
                return None
            parent = os.path.dirname(abs_path)
            key = ("linked", parent)
            linked = memo.get(key)
            if linked is None:
                linked = memo[key] = os.path.lexists(parent) and os.path.realpath(parent) != parent
            if linked:
                return None  # inside a symlinked dir: never descended
            v = guard.classify(scope, name, inherited, git, rules=rules, fparent=self._fold_of(parent_rel, memo))
            if v.kind == "never":
                return None
            if self._spelling(scope, memo) != scope:
                return files, dirs, links, sigs, hidden_out  # gone, or only a differently spelled entry exists
            if v.kind == "hidden":
                try:
                    mode = os.lstat(abs_path).st_mode
                except OSError:
                    mode = 0
                if stat_mod.S_ISDIR(mode) or stat_mod.S_ISREG(mode):  # not a symlink
                    hidden_out[scope] = self._hidden_entry(scope, name, stat_mod.S_ISDIR(mode), v)
                return files, dirs, links, sigs, hidden_out
            if os.path.isdir(abs_path) and not os.path.islink(abs_path):
                dirs.add(scope)
                self._walk(abs_path, scope, files, dirs, links, sigs, hidden_out=hidden_out,
                           inherited=(v.reason, v.rule) if v.kind == "partial" else None)
            elif os.path.lexists(abs_path):
                st = guard.file_ok(abs_path)
                if st is not None:
                    files[scope] = self._entry(scope, abs_path, st)
                    if os.path.islink(abs_path):
                        links[scope] = guard.rel_of(os.path.realpath(abs_path))
            return files, dirs, links, sigs, hidden_out
        self._walk(self.root, "", files, dirs, links, sigs, hidden_out=hidden_out)
        return files, dirs, links, sigs, hidden_out
