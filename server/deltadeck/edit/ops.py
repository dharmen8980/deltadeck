"""Save, create folder, move, duplicate and delete (Editor mixin; the plumbing is in editor.py)."""

from __future__ import annotations

import errno
import os
import posixpath
import stat as stat_mod

from ..core.hashing import sha256_hex
from ..fs.filetypes import ext_of
from ..fs.fsops import fsync_fd, lstat_at, open_regular, parent_fd, rename_noreplace
from ..fs.pathnames import fold
from .constants import VIEW_ONLY_EXT
from .errors import EditError


class FileOps:
    def save(self, path: str, content: str, base_sha256: str | None, create: bool = False):
        if isinstance(path, str) and ext_of(path.rsplit("/", 1)[-1]) in VIEW_ONLY_EXT:
            raise EditError(415, "this file type is view-only: it cannot be edited or saved as text")
        data = content.encode("utf-8")
        if len(data) > self.s.edit_max_bytes:
            raise EditError(413, f"content larger than {self.s.edit_max_bytes} bytes")
        new_sha = sha256_hex(data)

        def fn():
            # an existing .env file, after reveal: saved in place with no history copy (it holds secrets)
            loc = self.wg.locate_secret(path) if self.s.allow_reveal else None
            secret = loc is not None
            loc = loc or self.wg.locate(path)
            hid = None
            if loc.exists:
                if not loc.is_file:
                    raise EditError(409, "a folder exists at this path")
                cur = self._current(loc.rel)
                if base_sha256 is None or create:
                    raise EditError(409, "file already exists", current=cur)
                if cur["sha256"] != base_sha256:
                    raise EditError(409, "file changed on disk since it was loaded", current=cur)
                if cur["sha256"] != new_sha:
                    hid = None if secret else self._history_save(loc.rel, "save")
                    self._atomic_write(loc.rel, data, stat_mod.S_IMODE(loc.st.st_mode))
                op = "save"
            else:
                if base_sha256 is not None and not create:
                    raise EditError(409, "file no longer exists", current=None)
                if not loc.parent_exists:
                    raise EditError(404, "parent folder does not exist")
                self._atomic_write(loc.rel, data, self.new_file_mode, exclusive=True)
                op = "create"
            res = self._result(loc, new_sha, len(data), hid)
            # no digest of a secret in the audit log
            self.audit.log(op, loc.rel, size=len(data), sha256=None if secret else new_sha, history_id=hid)
            return res, [loc.rel], None

        return self._run(fn)

    def mkdir(self, path: str):
        def fn():
            loc = self.wg.locate(path)
            if loc.exists:
                raise EditError(409, "already exists")
            names = loc.rel.split("/")
            top = self._mkdirs(names, loc.first_missing, len(names))
            self.audit.log("mkdir", loc.rel)
            return {"path": loc.rel}, [top], None

        return self._run(fn)

    def move(self, src: str, to: str, overwrite: bool = False, create_parents: bool = False):
        def fn():
            s = self.wg.locate(src)
            if not s.exists:
                raise EditError(404, "source not found")
            if not (s.is_file or s.is_dir):
                raise EditError(400, "only files and folders can be moved")
            d = self.wg.locate(to)
            dst_rel = d.rel
            case_rename = d.exists and os.path.samestat(s.st, d.st)
            if case_rename:
                if d.req_name == os.path.basename(s.abs) and posixpath.dirname(d.rel) == posixpath.dirname(s.rel):
                    raise EditError(400, "source and destination are the same")
                dst_rel = posixpath.join(posixpath.dirname(d.rel), d.req_name)
            if s.is_dir:
                if fold(dst_rel).startswith(fold(s.rel) + "/"):
                    raise EditError(400, "cannot move a folder into itself")
                self.wg.check_tree(s.abs)
            hid = None
            scopes = [s.rel, dst_rel]
            if d.exists and not case_rename:
                if not overwrite:
                    raise EditError(409, "destination exists")
                if s.is_dir or not d.is_file:
                    raise EditError(409, "only a file can overwrite a file")
                hid = self._history_save(d.rel, "move-overwrite")
            if not d.parent_exists:
                if not create_parents:
                    raise EditError(404, "destination folder does not exist")
                top = self._make_parents(d)
                if top:
                    scopes.append(top)
            with parent_fd(self.root, s.rel) as (sfd, sname), parent_fd(self.root, dst_rel) as (dfd, dname):
                now = lstat_at(sfd, sname)
                if now is None or not os.path.samestat(now, s.st):
                    raise EditError(409, "source changed while moving it")
                try:
                    if case_rename:
                        os.rename(sname, dname, src_dir_fd=sfd, dst_dir_fd=dfd)
                    elif d.exists:
                        os.replace(sname, dname, src_dir_fd=sfd, dst_dir_fd=dfd)
                    else:
                        rename_noreplace(sname, dname, src_dir_fd=sfd, dst_dir_fd=dfd)
                except OSError as e:
                    if e.errno == errno.EXDEV:
                        raise EditError(400, "cannot move across file systems")
                    raise
                fsync_fd(sfd)
                fsync_fd(dfd)
            self.history.rekey(s.rel, dst_rel)
            self.audit.log("move", s.rel, to=dst_rel, history_id=hid)
            return {"from": s.rel, "to": dst_rel, "history_id": hid}, scopes, [(s.rel, dst_rel)]

        return self._run(fn)

    def copy(self, src: str, to: str):
        def fn():
            s = self.wg.locate(src)
            if not s.exists:
                raise EditError(404, "source not found")
            if not s.is_file:
                raise EditError(400, "only files can be duplicated")
            d = self.wg.locate(to)
            if d.exists:
                raise EditError(409, "destination exists")
            if not d.parent_exists:
                raise EditError(404, "destination folder does not exist")
            with open_regular(self.root, s.rel) as f:
                sha, size = self._atomic_write(d.rel, f, stat_mod.S_IMODE(s.st.st_mode), exclusive=True)
            self.audit.log("copy", s.rel, to=d.rel, size=size, sha256=sha)
            return {"from": s.rel, "to": d.rel, "sha256": sha, "size": size}, [d.rel], None

        return self._run(fn)

    def delete(self, path: str):
        def fn():
            s = self.wg.locate(path)
            if not s.exists:
                raise EditError(404, "not found")
            if not (s.is_file or s.is_dir):
                raise EditError(400, "only files and folders can be deleted")
            if s.is_dir:
                self.wg.check_tree(s.abs)
            with parent_fd(self.root, s.rel) as (pfd, name):
                now = lstat_at(pfd, name)
                if now is None or not os.path.samestat(now, s.st):
                    raise EditError(409, "path changed while deleting it")
                man = self.trash.put(pfd, name, s.rel)
                fsync_fd(pfd)
            self.audit.log("delete", s.rel, trash_id=man["id"], size=man["size"])
            return {"path": s.rel, "trash_id": man["id"], "kind": man["kind"]}, [s.rel], None

        return self._run(fn)
