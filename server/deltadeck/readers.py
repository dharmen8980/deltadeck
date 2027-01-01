"""File readers: large-file-safe text chunks, CSV and XLSX previews."""

from __future__ import annotations

import csv
import io
import os
import re
import sys
import threading
from array import array
from collections import OrderedDict

from .core.units import KB, MB

CONTENT_MAX = 2 * MB  # /api/content limit
SMALL_TEXT = 256 * KB  # whole file in one segment at or below this
HEAD_TAIL = 128 * KB
CHUNK_MAX = 1 * MB  # hard server-side cap on any requested length
LINE_WINDOW = 256 * KB
CSV_MAX_ROWS = 5000
XLSX_MAX_ROWS = 1000
# A table page is held whole in the browser (find, sort and copy cover every cell; printing renders
# every row), so it is capped by its cells too: a wide or long-celled file would otherwise freeze the page.
TABLE_MAX_CELLS = 60_000
TABLE_MAX_COLS = 200
TABLE_CELL_MAX = 1000  # chars; longer cells are cut and end with "…"
TABLE_MAX_CHARS = 4 * MB  # all cells' text
CSV_COUNT_MAX = 64 * MB  # rows past this much of a file are estimated, not counted
CSV_CHECKPOINT = 1000  # data rows between remembered byte offsets (a page seeks to the nearest)
CSV_CHECKPOINTS_MAX = 50_000  # per file
CSV_INDEX_FILES = 8  # files whose checkpoints and row counts are remembered
PAGE_OFFSET_MAX = 10**12  # largest data-row offset a table page request may ask for
_BLOCK = 1 * MB

csv.field_size_limit(min(sys.maxsize, 2**31 - 1))


# --- text chunks -------------------------------------------------------------
def _utf8_forward(data: bytes, i: int) -> int:
    while i < len(data) and (data[i] & 0xC0) == 0x80:
        i += 1
    return i


def _utf8_back(data: bytes, i: int) -> int:
    while i > 0 and i < len(data) and (data[i] & 0xC0) == 0x80:
        i -= 1
    return i


def count_newlines(f, end: int) -> int:
    f.seek(0)
    n = 0
    pos = 0
    while pos < end:
        block = f.read(min(_BLOCK, end - pos))
        if not block:
            break
        n += block.count(b"\n")
        pos += len(block)
    return n


def offset_of_line(f, line: int, size: int) -> int:
    """Byte offset of the start of 1-based line `line` (clamped to the last line)."""
    if line <= 1:
        return 0
    f.seek(0)
    need = line - 1
    pos = 0
    last_start = 0
    while pos < size:
        block = f.read(_BLOCK)
        if not block:
            break
        i = -1
        while True:
            i = block.find(b"\n", i + 1)
            if i == -1:
                break
            need -= 1
            start = pos + i + 1
            if start < size:
                last_start = start
            if need == 0:
                return min(start, size)
        pos += len(block)
    return last_start


def read_segment(f, size: int, start: int, length: int) -> dict:
    """Read [start, start+length) snapped to line boundaries, never splitting UTF-8."""
    start = max(0, min(int(start), size))
    length = max(0, min(int(length), CHUNK_MAX))
    end = min(size, start + length)
    # read one extra byte before start so we know whether start is already at a line start
    lead = 1 if start > 0 else 0
    f.seek(start - lead)
    data = f.read(end - start + lead)
    base = start - lead
    s = lead
    e = len(data)
    if start > 0 and data[0:1] != b"\n":
        nl = data.find(b"\n", s, e)
        if nl != -1:
            s = nl + 1
        else:
            s = _utf8_forward(data, s)  # one giant line: fall back to a UTF-8 boundary
    if end < size:
        nl = data.rfind(b"\n", s, e)
        if nl != -1:
            e = nl + 1
        else:
            e = _utf8_back(data, e)
            if e < s:
                e = s
    seg_start, seg_end = base + s, base + e
    return {
        "start": seg_start,
        "end": seg_end,
        "start_line": count_newlines(f, seg_start) + 1,
        "text": data[s:e].decode("utf-8", errors="replace"),
    }


def _gaps(size: int, segments: list[dict]) -> list[dict]:
    gaps, pos = [], 0
    for seg in sorted(segments, key=lambda s: s["start"]):
        if seg["start"] > pos:
            gaps.append({"start": pos, "end": seg["start"]})
        pos = max(pos, seg["end"])
    if pos < size:
        gaps.append({"start": pos, "end": size})
    return gaps


def read_content(real: str) -> tuple[bytes, str | None]:
    """The file's bytes and its text as /api/content serves it (UTF-8, invalid bytes replaced).
    text is None if the file is over CONTENT_MAX (the bytes then stop at CONTENT_MAX + 1). Shared
    with seen's commit-by-digest, which only works while both decode the file identically.
    Raises OSError."""
    with open(real, "rb") as f:
        data = f.read(CONTENT_MAX + 1)
    if len(data) > CONTENT_MAX:
        return data, None
    return data, data.decode("utf-8", errors="replace")


def text_chunks(real: str, size: int, start: int | None = None, length: int | None = None,
                line: int | None = None) -> dict:
    with open(real, "rb") as f:
        if line is not None:
            off = offset_of_line(f, max(1, line), size)
            seg = read_segment(f, size, max(0, off - LINE_WINDOW // 2), LINE_WINDOW)
            if not (seg["start"] <= off < seg["end"] or off >= size):  # extremely long line: start at it
                seg = read_segment(f, size, off, LINE_WINDOW)
            segments = [seg]
        elif start is not None:
            segments = [read_segment(f, size, start, HEAD_TAIL if length is None else length)]
        elif size <= SMALL_TEXT:
            segments = [read_segment(f, size, 0, size)]
        else:
            head = read_segment(f, size, 0, HEAD_TAIL)
            tail = read_segment(f, size, size - HEAD_TAIL, HEAD_TAIL)
            segments = [head, tail] if tail["start"] > head["end"] else [read_segment(f, size, 0, CHUNK_MAX)]
    return {"size": size, "segments": segments, "gaps": _gaps(size, segments)}


# --- CSV -----------------------------------------------------------------------
def _clip(row: list[str]) -> list[str]:
    return [c if len(c) <= TABLE_CELL_MAX else c[:TABLE_CELL_MAX - 1] + "…" for c in row[:TABLE_MAX_COLS]]


class _TableBudget:
    """Rows taken into a preview page (the header first) until its row, cell or text cap is reached."""

    def __init__(self, max_rows: int):
        self.max_rows, self.rows, self.cells, self.chars = max_rows, 0, 0, 0
        self.full = False
        self.width = 0  # widest row seen, uncut
        self.cols_truncated = False
        self.base = (0, 0)  # the header's cells and chars

    def take(self, row: list[str]) -> list[str] | None:
        self.width = max(self.width, len(row))
        if self.full:
            return None
        out = _clip(row)
        cells, chars = len(out), sum(len(c) for c in out)
        if self.rows and (self.rows >= self.max_rows or self.cells + cells > TABLE_MAX_CELLS
                          or self.chars + chars > TABLE_MAX_CHARS):
            self.full = True
            return None
        self.rows, self.cells, self.chars = self.rows + 1, self.cells + cells, self.chars + chars
        self.cols_truncated = self.cols_truncated or len(row) > TABLE_MAX_COLS
        if self.rows == 1:
            self.base = (self.cells, self.chars)
        return out

    def page_size(self, n: int) -> int:
        """Data rows a page holds: exact when this one was cut, else estimated from its rows."""
        if self.full:
            return max(1, n)
        cap = self.max_rows - 1
        if not n:
            return cap
        cells, chars = self.cells - self.base[0], self.chars - self.base[1]
        return max(1, min(cap, (TABLE_MAX_CELLS - self.base[0]) * n // max(1, cells),
                          (TABLE_MAX_CHARS - self.base[1]) * n // max(1, chars)))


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
_csv_lock = threading.Lock()


def _csv_index_for(real: str, sig: tuple[int, int]) -> _CsvIndex:
    with _csv_lock:
        idx = _csv_index.get(real)
        if idx is None or idx.sig != sig:
            idx = _csv_index[real] = _CsvIndex(sig)
        _csv_index.move_to_end(real)
        while len(_csv_index) > CSV_INDEX_FILES:
            _csv_index.popitem(last=False)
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
        sample = f.read(64 * KB)
    if ext == "tsv":
        dialect: type[csv.Dialect] | csv.Dialect = csv.excel_tab
    else:
        try:
            dialect = csv.Sniffer().sniff(sample, delimiters=",;\t|")
        except csv.Error:
            dialect = csv.excel
    index = _csv_index_for(real, (size, st.st_mtime_ns))
    pos = [0]  # bytes of the file parsed so far
    lines = _csv_lines(real, 0, pos)
    try:
        reader = csv.reader(lines, dialect)
        budget = _TableBudget(CSV_MAX_ROWS + 1)  # the header too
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
        with _csv_lock:
            for i, p in enumerate(new):
                if base + i == len(points):
                    points.append(p)
            index.width = width = max(index.width, budget.width)
    finally:
        lines.close()
    return {"header": header, "rows": rows, "offset": offset, "total_rows": total,
            "truncated": total > len(rows), "has_more": budget.full, "page_size": budget.page_size(len(rows)),
            "total_estimated": estimated, "total_cols": width, "cols_truncated": budget.cols_truncated}


# --- XLSX ----------------------------------------------------------------------
def _cell(v) -> str:
    if v is None:
        return ""
    if isinstance(v, float) and v.is_integer():
        return str(int(v))
    return str(v)


# per workbook (as of its size and mtime): each sheet's (rows, widest row), counted once for paging
_xlsx_counts: OrderedDict[str, tuple[tuple[int, int], list[tuple[int, int]]]] = OrderedDict()


def read_xlsx(real: str, sheet: int = 0, offset: int = 0) -> dict:
    """Every sheet's name and data-row count, and the header (first row) and one page of data rows
    from data row `offset` of sheet `sheet` (clamped to the last sheet)."""
    from openpyxl import load_workbook

    with open(real, "rb") as fh:
        st = os.fstat(fh.fileno())
        data = io.BytesIO(fh.read())
    sig = (st.st_size, st.st_mtime_ns)
    wb = load_workbook(data, read_only=True, data_only=True)
    try:
        sheets = wb.worksheets
        sheet = max(0, min(sheet, len(sheets) - 1))
        with _csv_lock:
            hit = _xlsx_counts.get(real)
            counts = hit[1] if hit and hit[0] == sig else None
        budget = _TableBudget(XLSX_MAX_ROWS + 1)  # the header too
        header: list[str] = []
        rows: list[list[str]] = []
        if counts is None:  # one pass over each sheet; the page is taken on the way
            counts = []
            for i, ws in enumerate(sheets):
                n = width = 0
                for row in ws.iter_rows(values_only=True):
                    n += 1
                    width = max(width, len(row))
                    if i != sheet or budget.full or 1 < n <= offset + 1:
                        continue
                    if (out := budget.take([_cell(v) for v in row])) is None:
                        continue
                    if n == 1:
                        header = out
                    else:
                        rows.append(out)
                counts.append((n, width))
            with _csv_lock:
                _xlsx_counts[real] = (sig, counts)
                _xlsx_counts.move_to_end(real)
                while len(_xlsx_counts) > CSV_INDEX_FILES:
                    _xlsx_counts.popitem(last=False)
        elif sheets:
            ws = sheets[sheet]
            first = next(ws.iter_rows(max_row=1, values_only=True), None)
            if first is not None:
                header = budget.take([_cell(v) for v in first]) or []
                for row in ws.iter_rows(min_row=offset + 2, values_only=True):
                    if (out := budget.take([_cell(v) for v in row])) is None:
                        break
                    rows.append(out)
        n, width = counts[sheet] if counts else (0, 0)
        total = max(0, n - 1)
        return {"sheets": [{"name": ws.title, "total_rows": max(0, c[0] - 1)} for ws, c in zip(sheets, counts)],
                "sheet": sheet, "header": header, "rows": rows, "offset": offset, "total_rows": total,
                "truncated": total > len(rows), "has_more": offset + len(rows) < total,
                "page_size": budget.page_size(len(rows)), "total_cols": width,
                "cols_truncated": budget.cols_truncated}
    finally:
        wb.close()
