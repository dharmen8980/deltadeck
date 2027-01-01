// Find in table cells: the cells as one text (one cell per line), and text matches mapped back to
// their cells. Pure, like core.ts; the cells target (targets/cells-target.ts) uses it.

import { findInText, type FindResult, type FindRunOptions } from "./core.ts";

export interface CellMatch {
  row: number;
  col: number;
  start: number;
  end: number;
}

/** Table cells as one text, one cell per line (line breaks and CRs in a cell become spaces). */
export interface CellsText {
  text: string;
  /** offset of each non-empty cell's text, ascending */
  starts: number[];
  rows: number[];
  cols: number[];
}

export function cellsText(rows: readonly (readonly string[])[], cols?: number): CellsText {
  const parts: string[] = [];
  const out: CellsText = { text: "", starts: [], rows: [], cols: [] };
  let pos = 0;
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r];
    const width = cols ?? row.length;
    for (let c = 0; c < width; c++) {
      const cell = row[c];
      if (!cell) continue;
      out.starts.push(pos);
      out.rows.push(r);
      out.cols.push(c);
      parts.push(/[\r\n]/.test(cell) ? cell.replace(/[\r\n]/g, " ") : cell);
      pos += cell.length + 1;
    }
  }
  out.text = parts.join("\n");
  return out;
}

/** Text matches (from findInText on `ct.text`) as cell matches. */
export function cellMatches(ct: CellsText, r: Pick<FindResult, "starts" | "ends">): CellMatch[] {
  const out: CellMatch[] = new Array(r.starts.length);
  let k = 0;
  for (let i = 0; i < r.starts.length; i++) {
    const s = r.starts[i];
    while (k + 1 < ct.starts.length && ct.starts[k + 1] <= s) k++;
    const base = ct.starts[k];
    out[i] = { row: ct.rows[k], col: ct.cols[k], start: s - base, end: r.ends[i] - base };
  }
  return out;
}

export interface CellFindResult {
  matches: CellMatch[];
  capped: boolean;
  timedOut: boolean;
}

/** Matches in table cells (row-major, in the given row order); a match never spans cells. */
export function findInCells(
  rows: readonly (readonly string[])[],
  re: RegExp,
  opts: FindRunOptions & { cols?: number } = {},
): CellFindResult {
  const ct = cellsText(rows, opts.cols);
  const r = findInText(ct.text, re, opts);
  return { matches: cellMatches(ct, r), capped: r.capped, timedOut: r.timedOut };
}
