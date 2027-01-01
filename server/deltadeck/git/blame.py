"""Blame of a range of lines of one file (GitRepo.blame, /api/git/blame) from
`git blame --porcelain`."""

from __future__ import annotations

from ..readers import CONTENT_MAX
from .blob import line_count, looks_binary
from .constants import BLAME_HEADER_FIELDS, OID
from .process import GitError


class BlameMixin:
    """GitRepo's blame method (GitRepo supplies run, head, guard and the path rules)."""

    def blame(self, path: str | None, start: int, count: int) -> dict:
        rel, st = self._resolve(path, allow_missing=False)
        assert st is not None
        if st.st_size > CONTENT_MAX:
            raise GitError(413, "file too large to blame")
        r = self.guard.resolve(rel)
        with open(r.real, "rb") as f:
            data = f.read(CONTENT_MAX + 1)
        if looks_binary(data):
            raise GitError(400, "binary file")
        total = line_count(data)
        git_rel = self._real_rel(rel)
        base = {"path": rel, "start": start, "total": total, "lines": [], "commits": {}}
        entry = self._entry_for(git_rel)
        if not self.head() or (entry is not None and entry.status == "??"):
            return {**base, "tracked": False}
        if total == 0 or start > total:
            return {**base, "tracked": True}
        end = min(total, start + count - 1)
        out = self.run(["blame", "--porcelain", "--no-textconv", "-L", f"{start},{end}", "--",
                        self.git_path(git_rel)], ok=(0, 128))
        lines, commits = parse_blame(out)
        if not lines:
            return {**base, "tracked": False}
        return {**base, "tracked": True, "lines": lines, "commits": commits}


def parse_blame(out: bytes) -> tuple[list[dict], dict[str, dict]]:
    lines: list[dict] = []
    commits: dict[str, dict] = {}
    cur: dict | None = None
    cur_oid = ""
    for raw in out.split(b"\n"):
        if raw.startswith(b"\t"):
            if cur is not None:
                cur["text"] = raw[1:].decode("utf-8", errors="replace").rstrip("\r")
                lines.append(cur)
            cur = None
            continue
        head = raw.split(b" ")
        if cur is None and len(head) >= BLAME_HEADER_FIELDS and OID.match(head[0].decode("ascii", "replace")):
            cur_oid = head[0].decode()
            cur = {"line": int(head[2]), "origLine": int(head[1]), "commit": cur_oid}
            if cur_oid not in commits:
                commits[cur_oid] = {"short": cur_oid[:8], "author": "", "authorTime": 0, "summary": "",
                                    "uncommitted": set(cur_oid) == {"0"}}
            continue
        if cur is None:
            continue
        key, _, val = raw.partition(b" ")
        c = commits[cur_oid]
        if key == b"author":
            c["author"] = val.decode("utf-8", "replace")
        elif key == b"author-time" and val.isdigit():
            c["authorTime"] = int(val)
        elif key == b"summary" and not c["uncommitted"]:
            c["summary"] = val.decode("utf-8", "replace")
    return lines, commits
