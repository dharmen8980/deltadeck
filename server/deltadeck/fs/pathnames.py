"""Path spelling: Unicode normalisation, case folding and canonical on-disk paths. APFS is case- and
normalisation-insensitive, so names are compared folded and paths are checked by identity too."""

from __future__ import annotations

import os
import sys
import unicodedata

from ..core.hashing import sha256_hex

ROOT_KEY_LEN = 24  # hex characters of a root key
F_GETPATH_BUF = 1024  # MAXPATHLEN: the buffer F_GETPATH fills


def nfc(rel: str) -> str:
    """NFC form (how paths are stored and compared), skipping ASCII, which is always NFC."""
    return rel if rel.isascii() else unicodedata.normalize("NFC", rel)


def fold(name: str) -> str:
    """Canonical form for name matching: NFKC + casefold (so e.g. U+017F 'long s' == 's',
    NFD == NFC). APFS is case- and normalisation-insensitive, so plain .lower() is not enough."""
    if name.isascii():
        return name.lower()  # the same result, without the two normalisations (the walker's hot path)
    return unicodedata.normalize("NFKC", unicodedata.normalize("NFKC", name).casefold())


def fold_rel(rel: str) -> str:
    """A root-relative path folded component by component (how choices and kept paths are keyed)."""
    return fold(rel) if "/" not in rel else "/".join(fold(c) for c in rel.split("/"))


def ancestors(frel: str):
    """The proper ancestors of a (folded) root-relative path, nearest last ("a", "a/b" for a/b/c)."""
    i = frel.find("/")
    while i != -1:
        yield frel[:i]
        i = frel.find("/", i + 1)


def root_key(root: str) -> str:
    """Short stable name for a canonical root path (recovery store dir, search index file)."""
    return sha256_hex(root)[:ROOT_KEY_LEN]


def darwin_fd_path(fd: int) -> str:
    """macOS: the path of an open descriptor as stored on disk (F_GETPATH)."""
    import fcntl

    buf = fcntl.fcntl(fd, fcntl.F_GETPATH, bytes(F_GETPATH_BUF))
    return os.fsdecode(buf.split(b"\0", 1)[0])


def canonical_path(path: str) -> str:
    """realpath, then (on macOS) the on-disk spelling of the longest existing prefix.

    os.path.realpath resolves symlinks but keeps the requested letter case and Unicode
    normalisation, while APFS treats 'ROOT' and 'root' (or NFD and NFC) as the same folder. The
    kernel's F_GETPATH on an open descriptor returns the name as stored on disk."""
    real = os.path.realpath(path)
    head, tail = real, []
    while not os.path.lexists(head):
        nh, t = os.path.split(head)
        if nh == head:
            break
        tail.append(t)
        head = nh
    if sys.platform == "darwin":
        try:
            fd = os.open(head, os.O_RDONLY)
            try:
                got = darwin_fd_path(fd)
            finally:
                os.close(fd)
            if got and os.path.isabs(got):
                head = got
        except (OSError, AttributeError, ImportError):
            pass
    return os.path.join(head, *reversed(tail)) if tail else head


def _str_within(child: str, parent: str) -> bool:
    try:
        return os.path.commonpath([child, parent]) == parent
    except ValueError:
        return False


def _id_within(child: str, parent: str) -> bool:
    """Identity check: is `parent` (by st_dev/st_ino) `child` itself or one of its existing
    ancestors? Independent of spelling, case and normalisation."""
    try:
        pst = os.stat(parent)
    except OSError:
        return False
    cur = os.path.realpath(child)
    while True:
        try:
            if os.path.samestat(os.stat(cur), pst):
                return True
        except OSError:
            pass
        nxt = os.path.dirname(cur)
        if nxt == cur:
            return False
        cur = nxt


def path_within(child: str, parent: str) -> bool:
    """True if child is parent or below it, robust to case/normalisation variants (APFS) and to
    symlinks. Errs towards True (folded string comparison) because it guards the recovery store."""
    c, p = canonical_path(child), canonical_path(parent)
    return _str_within(c, p) or _str_within(fold(c), fold(p)) or _id_within(c, p)
