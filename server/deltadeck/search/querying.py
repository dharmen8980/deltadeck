"""SearchIndex's queries (deltadeck.search): file names and content hits with their snippet lines,
and identifier completion from the names tables."""

from __future__ import annotations

import logging
import sqlite3
import time
from http import HTTPStatus

from ..docx import DOCX_MAX, DocxError, convert_cached
from ..fs.filetypes import ext_of
from ..fs.names import NAME_MAX, family_exts
from ..fs.relpath import PathError, check_rel
from ..store import Entry
from .constants import (
    COMPLETE_SCAN,
    MAX_COMPLETE,
    MAX_FILES,
    MAX_NAMES,
    SNIPPET_BUDGET,
)
from .query import build_match_query, folder_ok, match_lines, needles_for, types_filter

_NO_TIME = object()  # _snippet_text: no time left to convert a .docx

log = logging.getLogger(__package__)  # "deltadeck.search"


class IndexQueries:
    """The read half of SearchIndex: state lives on the index (see SearchIndex.__init__)."""

    def _snippet_text(self, e: Entry, deadline: float):
        """The current text of a hit, read from disk through the path guard (the file may have
        changed or gone since it was indexed): at most the per-file limit; a .docx's markdown
        from the conversion cache, converted only while the per-query budget lasts. None: gone or
        unreadable; _NO_TIME: a .docx not converted in time. With the file's (size, mtime_ns)."""
        try:
            r, st = self.store.guard.resolve_file(e.path)
        except PathError:
            return None, None
        sig = (st.st_size, st.st_mtime_ns)
        if e.kind == "docx":
            left = deadline - time.monotonic()
            if st.st_size > DOCX_MAX:
                return None, sig
            try:
                return convert_cached(r.real, images=False, st=st, wait=left, recent=False).markdown, sig
            except DocxError as err:
                return (_NO_TIME if err.status == HTTPStatus.SERVICE_UNAVAILABLE else None), sig
            except OSError:
                return None, sig
        try:
            with open(r.real, "rb") as f:
                data = f.read(self.max_bytes)
        except OSError:
            return None, sig
        return data.decode("utf-8", errors="replace"), sig

    def search(self, q: str, folder: str = "", types: str | None = None, limit: int = MAX_FILES) -> dict:
        q = (q or "").strip()
        out = {**self.status(), "names": [], "content": []}
        if not q:
            return out
        tset = types_filter(types)
        folder = (folder or "").strip("/")
        limit = max(1, min(int(limit or MAX_FILES), MAX_FILES))

        # file names
        terms = [t.lower() for t in q.split()]
        hits = []
        for e in self.store.all_entries():
            lp = e.path.lower()
            if not all(t in lp for t in terms):
                continue
            if not folder_ok(e.path, folder) or (tset is not None and e.ext not in tset):
                continue
            ln = e.name.lower()
            hits.append((0 if all(t in ln for t in terms) else 1, len(e.path), e.path, e))
        hits.sort(key=lambda h: h[:3])
        out["names"] = [{"path": e.path, "name": e.name, "kind": e.kind} for *_, e in hits[:MAX_NAMES]]

        # content: FTS first (CROSS JOIN keeps that order), then the file rows
        mq = build_match_query(q)
        if mq is None:
            return out
        sql = ("SELECT f.path, f.size, f.mtime_ns, bm25(docs) FROM docs CROSS JOIN files f ON f.id = docs.rowid"
               " WHERE docs MATCH ?")
        args: list = [mq]
        if folder:
            sql += " AND (f.path = ? OR substr(f.path, 1, ?) = ?)"
            args += [folder, len(folder) + 1, folder + "/"]
        if tset is not None:
            sql += f" AND f.ext IN ({','.join('?' * len(tset))})"
            args += sorted(tset)
        sql += " ORDER BY bm25(docs) LIMIT ?"
        args.append(limit)
        gen = self._gen
        try:
            with self._lock:
                if self._db is None:
                    return out
                rows = self._db.execute(sql, args).fetchall()
        except sqlite3.OperationalError:  # busy, or a query FTS5 rejects
            return out
        except sqlite3.DatabaseError:  # corrupt (the old in-memory index could not be)
            log.exception("search index broken; rebuilding")
            self._broken(gen)
            out.update(self.status())
            return out
        needles = needles_for(q)
        deadline = time.monotonic() + SNIPPET_BUDGET
        with self.store.guard.cached_listings():  # the hits share directories
            for path, size, mtime_ns, score in rows:
                hit = self._hit(path, (size, mtime_ns), score, needles, q, deadline)  # one text at a time
                if hit is not None:
                    out["content"].append(hit)
        return out

    def _hit(self, path: str, sig: tuple[int, int], score: float, needles: list[str], q: str,
             deadline: float) -> dict | None:
        e = self.store.get(path)
        if e is None:
            return None
        body, now = self._snippet_text(e, deadline)
        # changed since indexed (on disk, maybe not yet seen by the watcher): its reindex is on the way
        stale = e.sig != sig or now != sig
        if body is None or (body is _NO_TIME and stale):
            return None  # gone, unreadable or changed
        if body is _NO_TIME:
            matches, count = [], 0  # a .docx past the snippet budget: listed without lines
        else:
            matches, count = match_lines(body, needles, q.split())
            if stale and not count:
                return None
        return {"path": path, "kind": e.kind, "score": -score, "matches": matches, "match_count": count}

    def complete(self, prefix: str, path: str = "", limit: int = MAX_COMPLETE) -> dict:
        """Identifiers of the indexed code files that start with `prefix` (any case), for editor
        completion: definitions first, then names used in files of the same language as `path`,
        in its folder, in its top folder, then the most used. `path` only ranks (it is never read).
        {"names": [{name, def, files}], "capped": the prefix has more rows than one query reads
        (a longer prefix may find names left out here)}. Empty while there is no index yet, or
        when the query fails."""
        empty = {"names": [], "capped": False}
        limit = max(1, min(int(limit or MAX_COMPLETE), MAX_COMPLETE))
        lp = prefix.lower()
        if not lp or len(lp) > NAME_MAX:
            return empty
        rel = check_rel(path, self.store.rel_hidden) if path else None
        exts, d, top = ["\0"], "\0", "\0"  # nothing matches the placeholders (not even ext '')
        if rel is not None:
            ext = ext_of(rel.rsplit("/", 1)[-1])
            if ext:
                exts = family_exts(ext)
            if "/" in rel:
                d, top = rel.rsplit("/", 1)[0] + "/", rel.split("/", 1)[0] + "/"
        # prefix ranges, no table scan: the names in the prefix range (words_name), their
        # definitions, then their other uses (the uses key), at most COMPLETE_SCAN rows each;
        # the window sums say whether either hit its cap
        sql = ("SELECT x.name, max(x.def), count(*), sum(x.n),"
               f" max(f.ext IN ({','.join('?' * len(exts))})), max(substr(f.path, 1, ?) = ?),"
               " max(substr(f.path, 1, ?) = ?),"
               " sum(sum(x.def)) OVER (), sum(count(*) - sum(x.def)) OVER ()"
               " FROM (SELECT * FROM (SELECT w.id, w.name, u.file_id, u.def, u.n FROM words w CROSS JOIN uses u"
               "  ON u.word_id = w.id AND u.def = 1 WHERE w.name >= ? AND w.name < ? LIMIT ?)"
               " UNION ALL SELECT * FROM (SELECT w.id, w.name, u.file_id, u.def, u.n FROM words w CROSS JOIN uses u"
               "  ON u.word_id = w.id AND u.def = 0 WHERE w.name >= ? AND w.name < ? LIMIT ?)) x"
               " JOIN files f ON f.id = x.file_id GROUP BY x.id"
               " ORDER BY 2 DESC, 5 DESC, 6 DESC, 7 DESC, 4 DESC, length(x.name), x.name COLLATE BINARY LIMIT ?")
        hi = lp + "\U0010ffff"
        args = [*exts, len(d), d, len(top), top, lp, hi, COMPLETE_SCAN, lp, hi, COMPLETE_SCAN, limit]
        gen = self._gen
        try:
            with self._lock:
                if self._db is None:
                    return empty
                rows = self._db.execute(sql, args).fetchall()
        except sqlite3.OperationalError:  # busy
            return empty
        except sqlite3.DatabaseError:
            log.exception("search index broken; rebuilding")
            self._broken(gen)
            return empty
        capped = bool(rows) and max(rows[0][7], rows[0][8]) >= COMPLETE_SCAN
        return {"names": [{"name": n, "def": bool(isdef), "files": files} for n, isdef, files, *_ in rows],
                "capped": capped}
