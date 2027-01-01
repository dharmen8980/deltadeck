// Layout of the CSV / xlsx preview table (components/viewers/table/data-table.tsx): the row window's
// sizes and the stable column widths. No "@/" imports.

import { sampleRows } from "./virtual-rows.ts";

type Row = string[];

/** Rows rendered above and below the viewport. */
export const OVERSCAN = 20;
/** Row height until a row is measured: 13px text, one line, `p-2`. */
export const ROW_HEIGHT = 37;
/** The viewport height assumed for the first window, before the table is in the page. */
export const INITIAL_VIEW_PX = 1000;
/** A measured row height this close to the one in use counts as the same. */
export const ROW_HEIGHT_TOLERANCE_PX = 0.5;
/** Rows whose length counts toward the column count. */
export const WIDTH_SAMPLE_ROWS = 200;
/** Widest a column gets (cells clip to one line with an ellipsis). */
const MAX_COL = 512;
const MIN_COL = 40;
/** A cell's horizontal padding (`p-2`) and border; a header's sort icon and its gap. */
const CELL_PAD = 17;
const SORT_ICON = 18;
/** Characters of a cell measured (past the cap the exact width does not matter). */
const MEASURE_MAX_CHARS = 120;

/** A header cell's text: its own, or "Column <n>" when empty. */
export const columnLabel = (header: string[], i: number) => header[i] || `Column ${i + 1}`;

/**
 * Column widths from the text of the header and a sample of rows (in the cells' own font), so they
 * stay put while rows scroll in and out of the window. The first is the row-number column's.
 */
export function columnWidths(el: HTMLElement, header: string[], rows: Row[], width: number, lastRow: number): number[] | null {
  const ctx = document.createElement("canvas").getContext("2d");
  if (!ctx) return null;
  const cs = getComputedStyle(el);
  const font = `${cs.fontSize} ${cs.fontFamily}`;
  const measure = (text: string) => (text ? ctx.measureText(text).width : 0);
  ctx.font = `500 ${font}`;
  const out = Array.from({ length: width }, (_, i) => measure(columnLabel(header, i)) + SORT_ICON);
  ctx.font = font;
  for (const r of sampleRows(rows.length)) {
    const row = rows[r];
    for (let i = 0; i < width; i++) {
      const v = row[i];
      // past the cap the exact width does not matter
      if (v && out[i] < MAX_COL) out[i] = Math.max(out[i], measure(v.length > MEASURE_MAX_CHARS ? v.slice(0, MEASURE_MAX_CHARS) : v));
    }
  }
  const num = measure(lastRow.toLocaleString());
  return [num, ...out].map((w) => Math.min(MAX_COL, Math.max(MIN_COL, Math.ceil(w + CELL_PAD))));
}
