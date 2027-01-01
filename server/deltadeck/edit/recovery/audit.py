"""Audit log: <store dir>/audit.jsonl, one JSON line per mutation (never file contents)."""

from __future__ import annotations

import json
import os
import threading
import time

from ...core.layout import AUDIT_FILE

AUDIT_RECENT_DEFAULT = 100  # entries Audit.recent (and GET /api/edit/audit) returns by default
AUDIT_RECENT_MAX = 1000
AUDIT_LINE_BYTES = 2048  # tail bytes read per requested entry (lines are small: no contents)


class Audit:
    def __init__(self, data_dir: str):
        self.path = os.path.join(data_dir, AUDIT_FILE)
        self._lock = threading.Lock()

    def log(self, op: str, path: str, **extra) -> dict:
        rec = {"ts": time.time(), "op": op, "path": path}
        rec.update({k: v for k, v in extra.items() if v is not None})
        line = json.dumps(rec, ensure_ascii=False) + "\n"
        with self._lock:
            fd = os.open(self.path, os.O_WRONLY | os.O_APPEND | os.O_CREAT, 0o600)
            try:
                os.write(fd, line.encode("utf-8"))
            finally:
                os.close(fd)
        return rec

    def recent(self, limit: int = AUDIT_RECENT_DEFAULT) -> list[dict]:
        limit = max(1, min(int(limit), AUDIT_RECENT_MAX))
        try:
            with open(self.path, "rb") as f:
                f.seek(0, os.SEEK_END)
                end = f.tell()
                # the tail is enough: lines are small (no contents)
                f.seek(max(0, end - limit * AUDIT_LINE_BYTES))
                data = f.read()
        except OSError:
            return []
        lines = data.decode("utf-8", errors="replace").splitlines()
        if end > limit * AUDIT_LINE_BYTES and lines:
            lines = lines[1:]  # first line may be partial
        out = []
        for ln in reversed(lines):
            try:
                out.append(json.loads(ln))
            except ValueError:
                continue
            if len(out) >= limit:
                break
        return out
