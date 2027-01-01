"""Path rules for writes (WriteGuard) and where a requested path lands on disk (Loc)."""

from __future__ import annotations

import os
import stat as stat_mod
import unicodedata
from dataclasses import dataclass

from ..fs.guard import PathGuard
from ..fs.pathnames import fold
from ..fs.relpath import PathError
from .constants import MAX_NAME_BYTES
from .errors import EditError
from .names import bad_char


@dataclass
class Loc:
    rel: str  # root-relative, existing components spelled as on disk
    abs: str
    st: os.stat_result | None  # lstat of the target, None if it does not exist
    comps: list[str]
    first_missing: int  # index of the first missing component (len(comps) if all exist)
    req_name: str  # last component as requested

    @property
    def exists(self) -> bool:
        return self.st is not None

    @property
    def parent_exists(self) -> bool:
        return self.first_missing >= len(self.comps) - 1

    @property
    def is_dir(self) -> bool:
        return self.st is not None and stat_mod.S_ISDIR(self.st.st_mode)

    @property
    def is_file(self) -> bool:
        return self.st is not None and stat_mod.S_ISREG(self.st.st_mode)


class WriteGuard:
    """Path rules for writes: stricter than PathGuard (which only has to make reads safe)."""

    def __init__(self, guard: PathGuard):
        self.guard = guard
        self.root = guard.root

    def check_name(self, name: str, *, secret: bool = False) -> None:
        """secret: a protected name being located for an edit after reveal (locate_secret)."""
        if not isinstance(name, str) or name == "":
            raise EditError(400, "empty name")
        if name in (".", ".."):
            raise EditError(403, "path is outside the root")
        if "/" in name or "\\" in name or "\0" in name:
            raise EditError(400, "name must not contain '/', '\\' or NUL")
        nf = unicodedata.normalize("NFKC", name)
        if nf.strip() in (".", "..") or "/" in nf or "\\" in nf:
            raise EditError(403, "name looks like a path separator or traversal")
        if any(bad_char(c) for c in name):
            raise EditError(400, "name must not contain control characters")
        if len(name.encode("utf-8", errors="surrogatepass")) > MAX_NAME_BYTES:
            raise EditError(400, "name is longer than 255 bytes")
        if name != name.rstrip(" .") or name != name.lstrip(" "):
            raise EditError(400, "name must not start with a space or end with a space or dot")
        if self.guard.is_denied(name) and not secret:
            raise EditError(403, f"name is not allowed (deny list): {name}")
        if self.guard.is_always_hidden(name):
            raise EditError(403, f"name is not allowed: {name}")
        # an ignore-list name is judged by path (locate): in a folder git tracks, or shown, it is fine

    def split(self, rel) -> list[str]:
        if not isinstance(rel, str) or rel.strip() == "":
            raise EditError(400, "path is required")
        if "\0" in rel:
            raise EditError(400, "invalid path")
        if rel.startswith(("/", "\\")) or os.path.isabs(rel) or (len(rel) > 1 and rel[1] == ":"):
            raise EditError(403, "absolute paths are not allowed")
        if "\\" in rel:
            raise EditError(400, "use '/' as the path separator")
        comps = rel.split("/")
        if any(c in (".", "..") for c in comps):
            raise EditError(403, "path is outside the root")
        if any(c == "" for c in comps):
            raise EditError(400, "empty path component")
        for c in comps:
            self.check_name(c)
        return comps

    def locate(self, rel, *, allow_root: bool = False) -> Loc:
        if allow_root and rel in ("", None):
            st = os.lstat(self.root)
            return Loc("", self.root, st, [], 0, "")
        comps = self.split(rel)
        cur = self.root
        names: list[str] = []
        st: os.stat_result | None = None
        first_missing = len(comps)
        for i, c in enumerate(comps):
            last = i == len(comps) - 1
            name = None
            if first_missing == len(comps):
                try:
                    entries = os.listdir(cur)
                except OSError:
                    entries = []
                if c in entries:
                    name = c
                else:
                    k = fold(c)
                    cands = [e for e in entries if fold(e) == k]
                    if len(cands) > 1:
                        raise EditError(409, f"ambiguous name: {c}")
                    name = cands[0] if cands else None
            if name is None:
                first_missing = min(first_missing, i)
                names.append(c)
                st = None
                continue
            if self.guard.is_denied(name) or self.guard.is_always_hidden(name):
                raise EditError(403, "path is not allowed")
            p = os.path.join(cur, name)
            try:
                st = os.lstat(p)
            except OSError:
                raise EditError(409, "path changed while checking it")
            if stat_mod.S_ISLNK(st.st_mode):
                raise EditError(403, "symlinks cannot be edited or written through")
            if not last and not stat_mod.S_ISDIR(st.st_mode):
                raise EditError(400, f"not a folder: {'/'.join(names + [name])}")
            names.append(name)
            cur = p
        abs_path = os.path.join(self.root, *names)
        # belt and braces: the deepest existing folder must be its own realpath, inside the root
        anc = (os.path.dirname(abs_path) if first_missing == len(comps)
               else os.path.join(self.root, *names[:first_missing]))
        if os.path.realpath(anc) != anc or not self.guard.inside(anc) or not os.path.isdir(anc):
            raise EditError(403, "path is not allowed")
        if self.guard.excluded and self.guard.is_excluded(abs_path):
            raise EditError(403, "path is not allowed")
        rel_out = "/".join(names)
        v = self.guard.verdict(rel_out)  # dotfiles and what git ignores stay editable, like files you hid
        if v.kind == "never" or v.reason == "deny" and v.kind == "hidden":
            raise EditError(403, "path is not allowed: protected")
        if v.kind == "hidden" and v.reason == "ignore":
            raise EditError(403, f"path is not allowed: it would be hidden (ignore list: {v.rule})")
        if st is not None:
            try:  # the read gate must agree (deny on disk names, realpath inside the root)
                self.guard.resolve(rel_out)
            except PathError as e:
                raise EditError(e.status, e.detail)
        return Loc(rel_out, abs_path, st if first_missing == len(comps) else None, comps,
                   first_missing, comps[-1])

    def locate_secret(self, rel) -> Loc | None:
        """An existing protected file that may be edited after reveal (a .env file:
        PathGuard.is_editable_secret), or None when rel's last name is not one. Its folders pass
        locate's rules; the file itself must exist and be a regular file, never a symlink, so
        creating one stays refused (403)."""
        if not isinstance(rel, str) or "\0" in rel or "\\" in rel or rel.startswith("/"):
            return None  # locate refuses these
        parent, _, req = rel.rpartition("/")
        if not self.guard.is_editable_secret(req):
            return None
        self.check_name(req, secret=True)
        ploc = self.locate(parent, allow_root=True)
        if not ploc.is_dir:
            raise EditError(403, "protected files cannot be created")
        try:
            entries = os.listdir(ploc.abs)
        except OSError:
            entries = []
        cands = [req] if req in entries else [e for e in entries if fold(e) == fold(req)]
        if len(cands) > 1:
            raise EditError(409, f"ambiguous name: {req}")
        if not cands or not self.guard.is_editable_secret(cands[0]):
            raise EditError(403, "protected files cannot be created")
        name = cands[0]
        abs_path = os.path.join(ploc.abs, name)
        rel_out = f"{ploc.rel}/{name}" if ploc.rel else name
        try:
            st = os.lstat(abs_path)
        except OSError:
            raise EditError(409, "path changed while checking it")
        if stat_mod.S_ISLNK(st.st_mode):
            raise EditError(403, "symlinks cannot be edited or written through")
        if not stat_mod.S_ISREG(st.st_mode):
            raise EditError(403, "path is not allowed: protected")
        if (self.guard.excluded and self.guard.is_excluded(abs_path)) or self.guard.verdict(rel_out).kind == "never":
            raise EditError(403, "path is not allowed")
        try:  # the reveal gate must agree
            r = self.guard.resolve(rel_out, allow="denied")
        except PathError as e:
            raise EditError(e.status, e.detail)
        if r.real != abs_path:
            raise EditError(403, "path is not allowed")
        return Loc(rel_out, abs_path, st, rel_out.split("/"), len(rel_out.split("/")), req)

    def check_tree(self, abs_dir: str) -> None:
        """Refuse moving/deleting a folder that contains deny-listed entries (they are invisible
        in the UI, so the user cannot know what they would be moving)."""
        for dirpath, dirs, files in os.walk(abs_dir, followlinks=False):
            for n in dirs + files:
                if self.guard.is_denied(n):
                    raise EditError(403, "folder contains protected (deny-listed) files")
