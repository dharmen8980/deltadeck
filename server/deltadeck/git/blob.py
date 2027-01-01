"""The HEAD version of one file (GitRepo.file, /api/git/file): its blob as text, a .docx as
markdown, or flagged binary / too large."""

from __future__ import annotations

import os
from http import HTTPStatus

from ..docx import DOCX_MAX, DocxError, convert_blob_cached
from ..fs.filetypes import ext_of
from ..fs.relpath import PathError
from ..readers import CONTENT_MAX
from .constants import BINARY_SNIFF, LS_TREE_FIELDS, OID, SYMLINK_MODE
from .process import GitError


def looks_binary(data: bytes) -> bool:
    return b"\0" in data[:BINARY_SNIFF]


def line_count(data: bytes) -> int:
    if not data:
        return 0
    return data.count(b"\n") + (0 if data.endswith(b"\n") else 1)


class BlobMixin:
    """GitRepo's HEAD-version methods (GitRepo supplies run, head, git_path and the path rules)."""

    def _head_blob(self, git_path: str) -> dict | None:
        """{oid, size, text, binary, tooLarge} of git_path in HEAD, or None if it is not there."""
        out = self.run(["ls-tree", "-z", "-l", "--full-tree", "HEAD", "--", git_path])
        for tok in out.split(b"\0"):
            if not tok:
                continue
            meta, _, name = tok.partition(b"\t")
            if os.fsdecode(name) != git_path:
                continue
            f = meta.split()
            if len(f) < LS_TREE_FIELDS:
                return None
            mode, typ, oid, size = f[0].decode(), f[1].decode(), f[2].decode(), f[3].decode()
            if typ != "blob" or not OID.match(oid):
                return None  # a folder or a submodule
            n = int(size) if size.isdigit() else 0
            res = {"oid": oid[:12], "size": n, "text": None, "binary": False, "tooLarge": False}
            if mode == SYMLINK_MODE:
                res["binary"] = True  # a symlink: its target is not shown
                return res
            if ext_of(git_path) == "docx":
                return self._head_docx(oid, n, res)
            if n > CONTENT_MAX:
                res["tooLarge"] = True
                return res
            data = self.run(["cat-file", "blob", oid], limit=CONTENT_MAX + 1)
            if looks_binary(data):
                res["binary"] = True
            else:
                res["text"] = data.decode("utf-8", errors="replace")
            return res
        return None

    def _head_docx(self, oid: str, n: int, res: dict) -> dict:
        """A .docx in HEAD: its markdown (deltadeck.docx, the same pipeline and limits as the work
        tree's copy), so it is compared like the text the change tracker snapshots. Cached by the
        blob id and converted under the same lock as the viewer's conversions."""
        if n > DOCX_MAX:
            res["tooLarge"] = True
            return res
        try:
            res["text"] = convert_blob_cached(oid, lambda: self.run(["cat-file", "blob", oid],
                                                                    limit=DOCX_MAX + 1)).markdown
        except DocxError as e:
            if e.status == HTTPStatus.SERVICE_UNAVAILABLE:
                raise GitError(503, e.detail) from None
            res["binary"] = e.status != HTTPStatus.REQUEST_ENTITY_TOO_LARGE
            res["tooLarge"] = e.status == HTTPStatus.REQUEST_ENTITY_TOO_LARGE
        return res

    def file(self, path: str | None) -> dict:
        rel, st = self._resolve(path, allow_missing=True)
        git_rel = self._real_rel(rel) if st is not None else rel
        if self._rel_of_git(self.git_path(git_rel)) is None:
            raise PathError(403, "path is not allowed")
        head = self.head()
        entry = self._entry_for(git_rel)
        if st is None and (entry is None or entry.status != "D"):
            raise PathError(404, "not found")
        head_rel = entry.orig if entry is not None and entry.orig else git_rel
        blob = self._head_blob(self.git_path(head_rel)) if head else None
        return {"path": rel, "status": entry.status if entry else None, "origPath": entry.orig if entry else None,
                "head": blob, "headCommit": head[:12] if head else None, "exists": st is not None}
