// Outline symbols containing a change ("changed since you last looked"). Pure (no DOM, no React):
// unit tested with node --test.

import { lowerBound } from "../util/binary-search.ts";
import { indentWidth } from "../util/indent.ts";
import type { LineMarks, RemovedRun } from "./line-marks.ts";

/** What changedSymbols needs of an outline entry (lib/outline FlatSymbol, preorder). */
export interface SymbolRange {
  line: number;
  endLine?: number;
  depth: number;
}

/** Indentation of the first non-blank removed line; null when all of them are blank. */
function removedIndent(run: Pick<RemovedRun, "lines">): number | null {
  for (const l of run.lines) if (l.trim()) return indentWidth(l);
  return null;
}

/**
 * Indexes of the symbols whose line range holds a change: a changed line, or a
 * removal inside it or right after its last line (so a deleted tail of a body
 * counts), unless a symbol of the same or a shallower depth starts where the
 * removal sits (a whole function removed between two others marks neither, but
 * its class). Symbols without an end line extend to the line before the next
 * symbol at the same or a shallower depth (or to the end of the file).
 *
 * With `lineText` (1-based lines of the new text), a removal right after a
 * symbol's last line counts for it only when the removed text is indented deeper
 * than the symbol's own first line: the tail of its body (Python's last
 * `return`, even when the next def follows directly), not a sibling removed
 * after it (the last function of a file).
 */
export function changedSymbols(
  flat: readonly SymbolRange[],
  marks: Pick<LineMarks, "kinds" | "removed" | "lineCount">,
  lineText?: (n: number) => string | undefined,
): Set<number> {
  const out = new Set<number>();
  if (!flat.length) return out;
  const lines = [...marks.kinds.keys()].sort((a, b) => a - b);
  // A removal before line b sits between b - 1 and b; at the end, after the last line (lineCount + 1).
  const runs = marks.removed
    .map((r) => ({ at: r.beforeLine ?? marks.lineCount + 1, indent: removedIndent(r) }))
    .sort((a, b) => a.at - b.at);
  const cuts = runs.map((r) => r.at);
  if (!lines.length && !cuts.length) return out;
  /** line -> the shallowest depth of a symbol starting there */
  const starts = new Map<number, number>();
  for (const s of flat) starts.set(s.line, Math.min(starts.get(s.line) ?? s.depth, s.depth));
  // Implicit ends (preorder: a later entry at the same or a shallower depth closes the open ones).
  const ends = new Array<number>(flat.length).fill(Number.POSITIVE_INFINITY);
  const open: number[] = [];
  for (let i = 0; i < flat.length; i++) {
    while (open.length && flat[open[open.length - 1]].depth >= flat[i].depth) ends[open.pop()!] = flat[i].line - 1;
    open.push(i);
  }
  for (let i = 0; i < flat.length; i++) {
    const s = flat[i];
    const end = Math.max(s.line, s.endLine ?? ends[i]);
    const li = lowerBound(lines, s.line);
    if (li < lines.length && lines[li] <= end) {
      out.add(i);
      continue;
    }
    const last = Math.min(end, marks.lineCount);
    const head = lineText?.(s.line);
    for (let ci = lowerBound(cuts, s.line + 1); ci < cuts.length && cuts[ci] <= last + 1; ci++) {
      const c = cuts[ci];
      let hit: boolean;
      if (c <= last || head === undefined) hit = !((starts.get(c) ?? Number.POSITIVE_INFINITY) <= s.depth);
      else {
        const ri = runs[ci].indent;
        hit = ri !== null && ri > indentWidth(head);
      }
      if (hit) {
        out.add(i);
        break;
      }
    }
  }
  return out;
}
