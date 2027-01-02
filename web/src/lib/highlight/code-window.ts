// Windowing for the line-numbered code view (CodeLines): every line has an (empty) element, so
// anchors, change marks and the review basket find any line, but only the lines near the screen
// hold their text and highlighted tokens. No `@/` imports: unit tested with node --test.

import { lowerBoundBy } from "../util/binary-search.ts";
import { TAB_COLUMN_WIDTH } from "../util/indent.ts";
import { TAB_CODE } from "../constants/chars.ts";

/** Lines 0-based, `start` to `end` inclusive; null when none. */
export interface LineSpan {
  start: number;
  end: number;
}

/** The first index in [0, count) for which `pred` is false (`pred` is true then false), or count. */
export const lowerBound = lowerBoundBy;

/**
 * The lines (in document order, so their tops increase) that reach into [from, to): `rect(i)`
 * gives line i's top and bottom in the same coordinates. A few reads, whatever the line count.
 */
export function linesWithin(
  count: number,
  rect: (i: number) => { top: number; bottom: number },
  from: number,
  to: number,
): LineSpan | null {
  const start = lowerBound(count, (i) => rect(i).bottom <= from);
  const end = lowerBound(count, (i) => rect(i).top < to) - 1;
  return start <= end ? { start, end } : null;
}

/**
 * What to change for the lines with text to be `want` (plus `pinned`), given the ones that have
 * it now: lines in `want` without it are filled; those outside `keep` (a wider span, so scrolling
 * back and forth does not redo them) are emptied.
 */
export function planWindow(
  filled: ReadonlySet<number>,
  want: LineSpan | null,
  keep: LineSpan | null,
  pinned: ReadonlySet<number> = new Set(),
): { fill: number[]; empty: number[] } {
  const fill: number[] = [];
  const empty: number[] = [];
  if (want) for (let i = want.start; i <= want.end; i++) if (!filled.has(i)) fill.push(i);
  for (const i of pinned) if (!filled.has(i) && !(want && i >= want.start && i <= want.end)) fill.push(i);
  for (const i of filled) {
    const kept = (keep && i >= keep.start && i <= keep.end) || (want && i >= want.start && i <= want.end);
    if (!kept && !pinned.has(i)) empty.push(i);
  }
  return { fill, empty };
}

/** Columns a line takes in a monospace font (tabs to the next multiple of `tab`). */
export function lineColumns(line: string, tab = TAB_COLUMN_WIDTH): number {
  if (line.indexOf("\t") < 0) return line.length;
  let col = 0;
  for (let i = 0; i < line.length; i++) col = line.charCodeAt(i) === TAB_CODE ? col + tab - (col % tab) : col + 1;
  return col;
}

/** The widest line's columns: the code is that wide even while that line has no text. */
export function maxColumns(lines: readonly string[], tab = TAB_COLUMN_WIDTH): number {
  let max = 0;
  for (const l of lines) if (l.length > max || (l.length * tab > max && l.includes("\t"))) max = Math.max(max, lineColumns(l, tab));
  return max;
}

/** Line `start`'s column `startCol` to line `end`'s column `endCol` (0-based, end exclusive), newlines between. */
export function sliceLines(lines: readonly string[], start: number, startCol: number, end: number, endCol: number): string {
  if (end < start || !lines.length) return "";
  if (start === end) return lines[start].slice(startCol, endCol);
  const out = [lines[start].slice(startCol)];
  for (let i = start + 1; i < end; i++) out.push(lines[i]);
  out.push(lines[end].slice(0, endCol));
  return out.join("\n");
}
