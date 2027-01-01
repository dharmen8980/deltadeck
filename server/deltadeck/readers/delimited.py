"""CSV/TSV previews: the header and one page of data rows, with the checkpoints that let a deep
page seek near its first row (the CSV index cache)."""

from __future__ import annotations

import csv
import io
import os
import re
import sys
from array import array
from collections import OrderedDict

from ..core.units import KB, MB
from .table import TableBudget, cache_lock, remember

CSV_MAX_ROWS = 5000
CSV_COUNT_MAX = 64 * MB  # rows past this much of a file are estimated, not counted
CSV_CHECKPOINT = 1000  # data rows between remembered byte offsets (a page seeks to the nearest)
CSV_CHECKPOINTS_MAX = 50_000  # per file
CSV_SNIFF_BYTES = 64 * KB  # text the dialect is guessed from
CSV_DELIMITERS = ",;\t|"

csv.field_size_limit(min(sys.maxsize, 2**31 - 1))


class _CsvIndex:
    """What paging learned about one CSV file (as of its size and mtime): points[i] is the byte
    offset where data row i * CSV_CHECKPOINT starts, so a deep page seeks near its first row."""

    __slots__ = ("estimate", "points", "sig", "total", "width")

    def __init__(self, sig: tuple[int, int]):
        self.sig, self.points = sig, array("q")
        self.total: int | None = None  # data rows, once read to the end
        self.estimate: tuple[int, int] | None = None  # (data rows, bytes) counted before estimating
        self.width = 0



_csv_index: OrderedDict[str, _CsvIndex] = OrderedDict()


def _csv_index_for(real: str, sig: tuple[int, int]) -> _CsvIndex:
    with cache_lock:
        idx = _csv_index.get(real)
        if idx is None or idx.sig != sig:
            idx = _CsvIndex(sig)
        remember(_csv_index, real, idx)
        return idx


def _csv_lines(real: str, start: int, pos: list[int]):
    """The file's lines from byte `start` (split like text mode with newline=""); pos[0] is kept at
    the byte offset after the last line given. Invalid UTF-8 is escaped, so it is counted exactly
    (see _unescape)."""
    with open(real, "rb") as fb:
        fb.seek(start)
        with io.TextIOWrapper(fb, encoding="utf-8", errors="surrogateescape", newline="") as f:
            for line in f:
                pos[0] += len(line.encode("utf-8", "surrogateescape"))
                yield line


_ESCAPED = re.compile("[\udc80-\udcff]")


def _unescape(row: list[str]) -> list[str]:
    """Escaped invalid UTF-8 bytes in a row as "\ufffd" (as decoding with errors="replace")."""
    return [c.encode("utf-8", "surrogateescape").decode("utf-8", "replace") if _ESCAPED.search(c) else c
            for c in row]


def read_csv(real: str, ext: str, offset: int = 0) -> dict:
    """The header and one page of data rows from data row `offset` (0-based)."""
    st = os.stat(real)
    size = st.st_size
    with open(real, "r", encoding="utf-8", errors="replace", newline="") as f:
        sample = f.read(CSV_SNIFF_BYTES)
    if ext == "tsv":
        dialect: type[csv.Dialect] | csv.Dialect = csv.excel_tab
    else:
        try:
            dialect = csv.Sniffer().sniff(sample, delimiters=CSV_DELIMITERS)
        except csv.Error:
            dialect = csv.excel
    index = _csv_index_for(real, (size, st.st_mtime_ns))
    pos = [0]  # bytes of the file parsed so far
    lines = _csv_lines(real, 0, pos)
    try:
        reader = csv.reader(lines, dialect)
        budget = TableBudget(CSV_MAX_ROWS + 1)  # the header too
        header = _unescape(budget.take(next(reader, [])) or [])
        points, new = index.points, array("q")
        base = len(points)  # new[i] is checkpoint base + i
        if not base:
            new.append(pos[0])
        row = 0  # data rows passed
        k = min(offset // CSV_CHECKPOINT, base - 1)
        if k > 0:  # resume at a record boundary a previous read reached
            lines.close()
            row, pos[0] = k * CSV_CHECKPOINT, points[k]
            lines = _csv_lines(real, points[k], pos)
            reader = csv.reader(lines, dialect)
        known, estimate = index.total, index.estimate
        rows, total, estimated = [], None, False
        for rec in reader:
            row += 1
            if not row % CSV_CHECKPOINT and row // CSV_CHECKPOINT == base + len(new) < CSV_CHECKPOINTS_MAX:
                new.append(pos[0])
            if row <= offset:
                continue
            if (out := budget.take(rec)) is not None:
                rows.append(_unescape(out))
            elif known is not None:
                total = known
                break
            elif estimate and pos[0] <= estimate[1]:
                total, estimated = max(row, round(estimate[0] * size / estimate[1])), True
                break
            elif pos[0] > CSV_COUNT_MAX:
                # a huge file: estimate the rest from the bytes per row so far
                if size > pos[0]:
                    total, estimated = round(row * size / pos[0]), True
                    index.estimate = (row, pos[0])
                break
        else:
            index.total = row
        if total is None:
            total = row
        with cache_lock:
            for i, p in enumerate(new):
                if base + i == len(points):
                    points.append(p)
            index.width = width = max(index.width, budget.width)
    finally:
        lines.close()
    return {"header": header, "rows": rows, "offset": offset, "total_rows": total,
            "truncated": total > len(rows), "has_more": budget.full, "page_size": budget.page_size(len(rows)),
            "total_estimated": estimated, "total_cols": width, "cols_truncated": budget.cols_truncated}
