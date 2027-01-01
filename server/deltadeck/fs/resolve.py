"""PathGuard's gate: resolving a requested path to a real file inside the root, and the walker's
check of a candidate file (symlink targets included)."""

from __future__ import annotations

import os
import posixpath
import stat as stat_mod

from .relpath import PathError, Resolved


class GuardResolve:
    """Mixed into PathGuard (fs/guard.py), whose name rules, verdicts and disk_names it uses."""

    def _refused(self, allow: str):
        """name -> refused, for resolve(allow=...)."""
        if allow in ("none", "ignored"):
            return lambda n: self.is_denied(n) or self.is_always_hidden(n)
        if allow == "denied":
            return self.is_always_hidden
        raise ValueError(allow)

    def resolve(self, rel: str | None, allow: str = "none") -> Resolved:
        """allow: "none" refuses denied names and paths the ignore list hides (not a tracked file in
        node_modules/, nor a shown one), "ignored" lets those through, "denied" denied ones too (the
        reveal); always-hidden names are refused in every mode."""
        refused = self._refused(allow)
        strict = allow == "none"

        def rel_refused(p: str) -> bool:
            return any(refused(c) for c in p.split("/") if c and c not in (".", ".."))

        if rel is None or rel.strip() == "":
            raise PathError(400, "path is required")
        if "\0" in rel:
            raise PathError(400, "invalid path")
        if rel.startswith(("/", "\\")) or os.path.isabs(rel):
            raise PathError(403, "absolute paths are not allowed")
        if rel_refused(rel):
            raise PathError(403, "path is not allowed")
        if strict and self._ignore_hidden(rel):
            raise PathError(403, "path is not allowed")
        norm = posixpath.normpath(rel)
        if norm == "." or norm == ".." or norm.startswith("../"):
            raise PathError(403, "path is outside the root")
        joined = os.path.join(self.root, *norm.split("/"))
        real = os.path.realpath(joined)
        if not self.inside(real) or real == self.root:
            raise PathError(403, "path is outside the root")
        if self.excluded and (self.is_excluded(joined) or self.is_excluded(real)):
            raise PathError(403, "path is not allowed")
        if rel_refused(self.rel_of(real)):
            raise PathError(403, "path is not allowed")
        # Never go through a symlinked directory (the walker never descends them).
        parent = os.path.dirname(joined)
        if os.path.realpath(parent) != parent:
            raise PathError(403, "path is not allowed")
        if not os.path.exists(real):
            raise PathError(404, "not found")
        # Check the names exactly as they exist on disk (requested path and resolved target).
        names = self.disk_names(norm)
        if names is None or any(refused(n) for n in names):
            raise PathError(403, "path is not allowed")
        real_names = self.disk_names(self.rel_of(real))
        if real_names is None or any(refused(n) for n in real_names):
            raise PathError(403, "path is not allowed")
        canon = "/".join(names)
        if strict and (self._ignore_hidden(canon) or self._ignore_hidden("/".join(real_names))):
            raise PathError(403, "path is not allowed")
        joined = os.path.join(self.root, *names)
        return Resolved(rel=canon, abs=joined, real=real)

    def resolve_file(self, rel: str | None, allow: str = "none") -> tuple[Resolved, os.stat_result]:
        r = self.resolve(rel, allow)
        try:
            st = os.stat(r.real)
        except OSError:
            raise PathError(404, "not found")
        if not stat_mod.S_ISREG(st.st_mode):
            raise PathError(400, "not a regular file")
        return r, st

    # --- walker -----------------------------------------------------------
    def file_ok(self, abs_path: str) -> os.stat_result | None:
        """stat for a candidate file found by the walker, or None if it must be hidden."""
        try:
            lst = os.lstat(abs_path)
            if stat_mod.S_ISLNK(lst.st_mode):
                real = os.path.realpath(abs_path)
                if (not self.inside(real) or (self.excluded and self.is_excluded(real))
                        or self.rel_hidden(self.rel_of(real)) or self.disk_hidden(self.rel_of(real))):
                    return None
                st = os.stat(real)
            else:
                st = lst
        except OSError:
            return None
        return st if stat_mod.S_ISREG(st.st_mode) else None
