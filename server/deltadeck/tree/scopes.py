"""Scopes: the root-relative paths a rescan covers ('' = everything). Tests for "at or below a
scope", the minimal set of scopes, and the mapping of watcher-reported paths to scopes
(TreeScopes)."""

from __future__ import annotations

import os

FEW_SCOPES = 4  # up to this many scopes, scope_test compares each one; beyond it, it walks the path's parents


def under(path: str, scope: str) -> bool:
    return scope == "" or path == scope or path.startswith(scope + "/")


def scope_test(scopes):
    """p -> is p one of scopes or below one: O(depth) per path, however many scopes."""
    if "" in scopes:
        return lambda p: True
    if len(scopes) <= FEW_SCOPES:
        return lambda p: any(under(p, s) for s in scopes)
    ss = set(scopes)

    def test(p: str) -> bool:
        if p in ss:
            return True
        i = p.find("/")
        while i != -1:
            if p[:i] in ss:
                return True
            i = p.find("/", i + 1)
        return False

    return test


def minimal_scopes(scopes) -> list[str]:
    """Drop scopes covered by an ancestor scope."""
    out: list[str] = []
    for s in sorted(set(scopes)):
        if out and under(s, out[-1]):
            continue
        out.append(s)
    return out


class TreeScopes:
    """Store's mapping of watcher-reported absolute paths to scopes."""

    def scopes_for_paths(self, abs_paths) -> list[str]:
        """Map watcher-reported absolute paths to root-relative scopes."""
        return [s for p in abs_paths if (s := self.scope_of(p)) is not None]

    def scope_of(self, abs_path: str) -> str | None:
        """The root-relative scope of one watcher-reported path ("" = unknown: rescan all)."""
        p = os.path.normpath(abs_path)
        if not self.guard.inside(p):
            # FSEvents may report a differently spelled prefix (/private/var vs /var)
            parent = os.path.dirname(p)
            alt = os.path.join(os.path.realpath(parent), os.path.basename(p)) if os.path.exists(parent) else p
            if not self.guard.inside(alt):
                return ""  # unknown: fall back to a full rescan
            p = alt
        rel = self.guard.rel_of(p)
        return None if rel.startswith("..") else rel
