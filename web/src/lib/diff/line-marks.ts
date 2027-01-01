// "Changed since you last looked" for code and text: which lines of the new text
// are added or modified, where lines were removed, and the changed words of the
// modified lines. Pure (no DOM, no React) so it is unit tested with node --test.

import { plural } from "../files/format.ts";
import { lowerBound } from "../util/binary-search.ts";
import { LINE_MARKS_DEFAULTS, REMOVED_KEEP_LINES } from "./constants.ts";
import { diffWordsInLine } from "./word-diff.ts";
import type { LineDiff } from "./line-diff.ts";

export type LineChangeKind = "added" | "modified";

/** Removed lines, shown between two lines of the new text. */
export interface RemovedRun {
  /** new-text line the removal sits before; null = after the last line */
  beforeLine: number | null;
  /** 1-based line of the first removed line in the old text */
  oldStart: number;
  /** total removed lines in the run */
  count: number;
  /** their text (at most REMOVED_KEEP_LINES; `count` says how many there were) */
  lines: string[];
}

export interface LineMarks {
  /** new-text line number -> kind (unchanged lines are absent) */
  kinds: Map<number, LineChangeKind>;
  /** sorted by position, null (at the end) last */
  removed: RemovedRun[];
  /** first line of each run of changes (the line a pure removal sits before), sorted: prev/next navigation */
  anchors: number[];
  /** a removal after the last line has no line of its own to anchor on */
  removedAtEnd: boolean;
  /** changed character ranges [start, end) in modified lines (offsets in the line's text) */
  words: Map<number, [number, number][]>;
  counts: { added: number; modified: number; removed: number };
  /** lines in the new text */
  lineCount: number;
  /** the word highlights were cut short somewhere (caps or time budget) */
  partial: boolean;
}

export interface LineMarksOptions {
  /** compute word highlights (default true) */
  words?: boolean;
  /** time budget of the word highlights, ms */
  budgetMs?: number;
  /** at most this many modified lines get word highlights */
  maxPairs?: number;
  /** a run of changes with more modified lines than this gets none (a rewrite, not an edit) */
  maxRunPairs?: number;
  /** lines longer than this get none */
  maxLineChars?: number;
  /** more changed lines than this in all: no word highlights at all */
  maxChangedLines?: number;
  now?: () => number;
}

/** Changed ranges of the new side of a word diff, adjacent ones merged. */
function changedRanges(segs: { text: string; changed: boolean }[]): [number, number][] {
  const out: [number, number][] = [];
  let pos = 0;
  for (const s of segs) {
    const end = pos + s.text.length;
    if (s.changed && s.text.length) {
      const last = out[out.length - 1];
      if (last && last[1] === pos) last[1] = end;
      else out.push([pos, end]);
    }
    pos = end;
  }
  return out;
}

/**
 * Marks of a line diff (diffLineRows, normalized as the banner's) on the new
 * text. In each run of changes the k-th removed line pairs with the k-th added
 * one as "modified" (the block diff pairs blocks the same way); extra added lines
 * are "added", extra removed ones a RemovedRun after the run's last new line.
 */
export function lineMarks(diff: LineDiff, opts: LineMarksOptions = {}): LineMarks {
  const o = { ...LINE_MARKS_DEFAULTS, ...opts };
  const now = opts.now ?? Date.now;
  const kinds = new Map<number, LineChangeKind>();
  const removed: RemovedRun[] = [];
  const anchors: number[] = [];
  const words = new Map<number, [number, number][]>();
  const counts = { added: 0, modified: 0, removed: 0 };
  let lineCount = 0;
  for (const r of diff.rows) if (r.type === "ctx" || r.type === "add") lineCount++;
  const changedLines = diff.added + diff.removed;
  let wantWords = opts.words !== false && changedLines <= o.maxChangedLines;
  let partial = opts.words !== false && !wantWords;
  const until = now() + o.budgetMs;
  let pairs = 0;
  let removedAtEnd = false;

  const rows = diff.rows;
  let nextNew = 1; // new line number of the next unchanged or added line
  for (let i = 0; i < rows.length; ) {
    const r = rows[i];
    if (r.type !== "del" && r.type !== "add") {
      if (r.newNo !== undefined) nextNew = r.newNo + 1;
      i++;
      continue;
    }
    // One run of changes: its removed and added rows, in order.
    const dels: { text: string; oldNo: number }[] = [];
    const adds: { text: string; newNo: number }[] = [];
    for (; i < rows.length && (rows[i].type === "del" || rows[i].type === "add"); i++) {
      const x = rows[i];
      if (x.type === "del") dels.push({ text: x.text, oldNo: x.oldNo ?? 0 });
      else {
        adds.push({ text: x.text, newNo: x.newNo ?? nextNew });
        nextNew = (x.newNo ?? nextNew) + 1;
      }
    }
    const m = Math.min(dels.length, adds.length);
    const runPairsOk = m <= o.maxRunPairs;
    if (m > 0 && !runPairsOk && wantWords) partial = true;
    for (let k = 0; k < adds.length; k++) {
      const n = adds[k].newNo;
      if (k < m) {
        kinds.set(n, "modified");
        counts.modified++;
        if (!wantWords || !runPairsOk) continue;
        if (pairs >= o.maxPairs || now() > until) {
          wantWords = false;
          partial = true;
          continue;
        }
        const a = dels[k].text;
        const b = adds[k].text;
        if (a.length > o.maxLineChars || b.length > o.maxLineChars) {
          partial = true;
          continue;
        }
        pairs++;
        const w = diffWordsInLine(a, b);
        if (!w) continue;
        const ranges = changedRanges(w.new);
        if (ranges.length) words.set(n, ranges);
      } else {
        kinds.set(n, "added");
        counts.added++;
      }
    }
    const firstNew = adds.length ? adds[0].newNo : nextNew;
    if (dels.length > m) {
      const extra = dels.slice(m);
      const before = nextNew;
      const atEnd = before > lineCount;
      if (atEnd) removedAtEnd = true;
      removed.push({
        beforeLine: atEnd ? null : before,
        oldStart: extra[0].oldNo,
        count: extra.length,
        lines: extra.slice(0, REMOVED_KEEP_LINES).map((d) => d.text),
      });
      counts.removed += extra.length;
    }
    if (firstNew <= lineCount) anchors.push(firstNew);
  }
  return { kinds, removed, anchors, removedAtEnd, words, counts, lineCount, partial };
}

/** The changes (marks.anchors, sorted) in lines [from, to]: those in a part of a large file not loaded yet. */
export function anchorsBetween(anchors: readonly number[], from: number, to: number): number[] {
  const lo = lowerBound(anchors, from);
  const out: number[] = [];
  for (let i = lo; i < anchors.length && anchors[i] <= to; i++) out.push(anchors[i]);
  return out;
}

/** "3 lines removed" / "1 line removed at the end" */
export const removedLabel = (r: RemovedRun) => `${plural(r.count, "line")} removed${r.beforeLine === null ? " at the end" : ""}`;
