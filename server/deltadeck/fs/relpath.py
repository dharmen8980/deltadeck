"""Root-relative paths: the lexical check for stored paths, the resolved form and the refusal error."""

from __future__ import annotations

import os
import posixpath
from dataclasses import dataclass

from ..core.errors import HttpError

PATH_MAX = 4096  # longest stored root-relative path check_rel accepts


class PathError(HttpError):
    pass


def check_rel(rel: object, hidden) -> str | None:
    """Lexical path check for stored paths (the file may no longer exist: deleted or renamed).
    The path must be a normalised root-relative POSIX path with no denied/ignored component
    (`hidden(rel)`, PathGuard.rel_hidden). Returns the path, or None if it is refused."""
    if not isinstance(rel, str) or not rel or len(rel) > PATH_MAX or "\0" in rel or "\\" in rel:
        return None
    if rel.startswith("/") or os.path.isabs(rel) or posixpath.normpath(rel) != rel:
        return None
    if any(c in ("", ".", "..") for c in rel.split("/")):
        return None
    try:
        rel.encode("utf-8")
    except UnicodeEncodeError:  # lone surrogates
        return None
    if hidden(rel):
        return None
    return rel


@dataclass(frozen=True)
class Resolved:
    rel: str  # normalised POSIX path relative to root, as requested
    abs: str  # root-joined path (may be an in-root symlink)
    real: str  # realpath, guaranteed inside root

