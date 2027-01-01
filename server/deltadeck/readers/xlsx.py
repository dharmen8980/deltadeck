"""XLSX previews: every sheet's name and row count, and one page of one sheet (openpyxl, loaded on
first use)."""

from __future__ import annotations

import io
import os
from collections import OrderedDict

from .table import TableBudget, cache_lock, remember

XLSX_MAX_ROWS = 1000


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
        with cache_lock:
            hit = _xlsx_counts.get(real)
            counts = hit[1] if hit and hit[0] == sig else None
        budget = TableBudget(XLSX_MAX_ROWS + 1)  # the header too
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
            with cache_lock:
                remember(_xlsx_counts, real, (sig, counts))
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
