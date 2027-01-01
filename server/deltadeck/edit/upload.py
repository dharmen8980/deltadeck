"""Uploads: sanitised names, numbered when taken, each file written atomically (Editor mixin)."""

from __future__ import annotations

import posixpath
import stat as stat_mod

from ..fs.filetypes import ext_of
from ..fs.pathnames import fold
from .constants import MAX_SUFFIX
from .errors import EditError
from .names import sanitize_upload_name, suffixed


class UploadOps:
    def prepare_upload_name(self, raw: str) -> str:
        name = sanitize_upload_name(raw)
        ext = ext_of(name)
        if ext not in self.s.upload_ext:
            raise EditError(415, f"file type not allowed: {('.' + ext) if ext else '(no extension)'}",
                            name=raw)
        self.wg.check_name(name)
        return name

    def upload(self, dir_rel: str, files: list[tuple[str, object]], overwrite: bool = False,
               create_dir: bool = False):
        """files: [(raw filename, binary file object)], already size-checked while streaming."""
        if not files:
            raise EditError(400, "no files")
        names = [self.prepare_upload_name(raw) for raw, _f in files]  # validate all before writing

        def fn():
            d = self.wg.locate(dir_rel or "", allow_root=True)
            scopes: list[str] = []
            if not d.exists:
                if not create_dir:
                    raise EditError(404, "folder does not exist")
                names_ = d.rel.split("/")
                scopes.append(self._mkdirs(names_, d.first_missing, len(names_)))
            elif not d.is_dir:
                raise EditError(400, "not a folder")
            taken: set[str] = set()
            items = []
            for name, (_raw, fobj) in zip(names, files):
                cand, i = name, 0
                while True:
                    loc = self.wg.locate(posixpath.join(d.rel, cand) if d.rel else cand)
                    if fold(cand) in taken:
                        pass
                    elif not loc.exists or (overwrite and loc.is_file):
                        break
                    elif overwrite:
                        raise EditError(409, f"a folder exists at {loc.rel}")
                    i += 1
                    if i > MAX_SUFFIX:
                        raise EditError(409, f"too many files named like {name}")
                    cand = suffixed(name, i)
                taken.add(fold(cand))
                hid = None
                mode = self.new_file_mode
                if loc.exists:
                    hid = self._history_save(loc.rel, "upload-overwrite")
                    mode = stat_mod.S_IMODE(loc.st.st_mode)
                fobj.seek(0)
                sha, size = self._atomic_write(loc.rel, fobj, mode, exclusive=not loc.exists)
                self.audit.log("upload", loc.rel, size=size, sha256=sha, history_id=hid)
                items.append({"path": loc.rel, "size": size, "sha256": sha, "history_id": hid})
                scopes.append(loc.rel)
            return {"paths": [it["path"] for it in items], "items": items}, scopes, None

        return self._run(fn)
