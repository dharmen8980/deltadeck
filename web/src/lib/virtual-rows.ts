// Row windowing for the CSV / xlsx preview table (no "@/" imports: tested with plain node).
// Rows have one fixed height; only the rows in view, plus `overscan` on each side, are rendered.

/** Rows `start` (inclusive) to `end` (exclusive) of the list are rendered. */
export interface RowRange {
  start: number;
  end: number;
}

/**
 * The rows to render when the viewport's top is `viewTop` px below the first row's top (negative:
 * the list starts below the top of the viewport) and it is `viewHeight` px tall.
 */
export function visibleRange(viewTop: number, viewHeight: number, rowHeight: number, count: number, overscan: number): RowRange {
  if (count <= 0 || rowHeight <= 0) return { start: 0, end: 0 };
  const first = Math.floor(Math.max(0, viewTop) / rowHeight);
  const last = Math.ceil(Math.max(0, viewTop + viewHeight) / rowHeight);
  const start = Math.min(count, Math.max(0, first - overscan));
  const end = Math.min(count, Math.max(start, last + overscan));
  return { start, end };
}

/** The rows to render with row `index` in the middle of a `viewHeight` px viewport. */
export function rangeAround(index: number, viewHeight: number, rowHeight: number, count: number, overscan: number): RowRange {
  return visibleRange(scrollOffsetForIndex(index, rowHeight, viewHeight), viewHeight, rowHeight, count, overscan);
}

/** Where the viewport's top goes (px below the first row's top) to show row `index` in its middle. */
export function scrollOffsetForIndex(index: number, rowHeight: number, viewHeight: number): number {
  return Math.max(0, index * rowHeight + rowHeight / 2 - viewHeight / 2);
}

/** Heights of the spacers standing in for the rows above and below the rendered ones. */
export function spacerHeights(range: RowRange, rowHeight: number, count: number): { top: number; bottom: number } {
  return { top: range.start * rowHeight, bottom: Math.max(0, count - range.end) * rowHeight };
}

/** Rows whose text sets the column widths: the first `head`, then up to `spread` spaced through the rest. */
export function sampleRows(count: number, head = 100, spread = 400): number[] {
  const out: number[] = [];
  for (let i = 0; i < Math.min(count, head); i++) out.push(i);
  const rest = count - head;
  if (rest <= 0) return out;
  const step = Math.max(1, rest / spread);
  for (let x = head; x < count; x += step) {
    const i = Math.floor(x);
    if (i !== out[out.length - 1]) out.push(i);
  }
  return out;
}
