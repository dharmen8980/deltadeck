"""Which files are indexed (deltadeck.search): the per-file test and, over a cap, the plan."""

from __future__ import annotations

from ..docx import DOCX_MAX
from ..store import Entry
from .constants import INDEXED_KINDS, KIND_RANK


def selection_key(e: Entry) -> tuple:
    """Over a cap, files are indexed in this order until it is reached: documents (markdown,
    mermaid, .docx), then other text, code, JSON / CSV; within a kind shallower paths first, then
    smaller files, then by path."""
    return (KIND_RANK.get(e.kind, 9), e.path.count("/"), e.size, e.path)


def plan_selection(entries, max_bytes: int, max_files: int, max_total: int, skip=None):
    """(allowed paths or None for all, number of indexable files, cap reached: "" | "files" |
    "bytes"). Indexable: a searchable kind within the per-file limit; skip(entry) -> True leaves
    a file out (it could not be read or converted)."""
    return plan(entries, max_bytes, max_files, max_total, skip)[:3]


def plan(entries, max_bytes: int, max_files: int, max_total: int, skip=None):
    """plan_selection plus the selection_key of the last file let in (None: no cap) and the
    bytes they use: what SearchIndex.apply_change needs to judge a change without a new plan."""
    cands = [e for e in entries if indexable(e, max_bytes) and not (skip and skip(e))]
    total = sum(e.size for e in cands)
    if len(cands) <= max_files and total <= max_total:
        return None, len(cands), "", None, total
    cands.sort(key=selection_key)
    allowed: set[str] = set()
    used = 0
    reason = ""
    cutoff = None
    for e in cands:
        if len(allowed) >= max_files:
            reason = reason or "files"
            break
        if used + e.size > max_total:
            reason = "bytes"
            continue  # a smaller file further on may still fit
        allowed.add(e.path)
        used += e.size
        cutoff = e
    return allowed, len(cands), reason or "files", None if cutoff is None else selection_key(cutoff), used


def indexable(e: Entry, max_bytes: int) -> bool:
    if e.kind == "docx":
        return e.size <= DOCX_MAX
    return e.kind in INDEXED_KINDS and e.size <= max_bytes
