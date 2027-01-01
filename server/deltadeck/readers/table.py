"""What CSV and XLSX previews share: the per-page caps (TableBudget) and the small per-file cache
of what paging learned, kept under one lock."""

from __future__ import annotations

import threading
from collections import OrderedDict

from ..core.units import MB

# A table page is held whole in the browser (find, sort and copy cover every cell; printing renders
# every row), so it is capped by its cells too: a wide or long-celled file would otherwise freeze the page.
TABLE_MAX_CELLS = 60_000
TABLE_MAX_COLS = 200
TABLE_CELL_MAX = 1000  # chars; longer cells are cut and end with "…"
TABLE_MAX_CHARS = 4 * MB  # all cells' text
CSV_INDEX_FILES = 8  # files whose checkpoints and row counts are remembered (CSV and XLSX each)
PAGE_OFFSET_MAX = 10**12  # largest data-row offset a table page request may ask for

# Guards both readers' per-file caches (delimited._csv_index, xlsx._xlsx_counts).
cache_lock = threading.Lock()


def remember(cache: OrderedDict, key: str, value) -> None:
    """Store `value` as the most recently used entry; drop the oldest past CSV_INDEX_FILES.
    The caller holds cache_lock."""
    cache[key] = value
    cache.move_to_end(key)
    while len(cache) > CSV_INDEX_FILES:
        cache.popitem(last=False)


def clip_row(row: list[str]) -> list[str]:
    return [c if len(c) <= TABLE_CELL_MAX else c[:TABLE_CELL_MAX - 1] + "…" for c in row[:TABLE_MAX_COLS]]


class TableBudget:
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
        out = clip_row(row)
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

