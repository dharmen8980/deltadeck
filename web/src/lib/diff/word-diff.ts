// Word-level diff inside changed lines. Relative imports only (unit tested with node --test).

import { diffWordsWithSpace } from "diff";
import { INTRA_LINE_BUDGET_MS, INTRA_LINE_MAX_PAIRS, WORD_DIFF_MAX_CHARS, WORD_DIFF_MIN_SAME, WORD_DIFF_TIMEOUT_MS } from "./constants.ts";
import type { LineRow } from "./line-diff.ts";

/** A piece of one line; `changed` = not in the other version. */
export interface WordSegment {
  text: string;
  changed: boolean;
}

/**
 * Word-level diff of an edited line (jsdiff diffWordsWithSpace). null when the
 * lines are too long or mostly different: highlighting nearly everything helps
 * nobody, the line colour says it already.
 */
export function diffWordsInLine(oldLine: string, newLine: string): { old: WordSegment[]; new: WordSegment[] } | null {
  if (oldLine.length > WORD_DIFF_MAX_CHARS || newLine.length > WORD_DIFF_MAX_CHARS) return null;
  const parts = diffWordsWithSpace(oldLine, newLine, { timeout: WORD_DIFF_TIMEOUT_MS });
  if (!parts) return null;
  const out = { old: [] as WordSegment[], new: [] as WordSegment[] };
  let same = 0;
  for (const p of parts) {
    if (!p.added) out.old.push({ text: p.value, changed: Boolean(p.removed) });
    if (!p.removed) out.new.push({ text: p.value, changed: Boolean(p.added) });
    if (!p.added && !p.removed) same += p.value.length;
  }
  if (same < WORD_DIFF_MIN_SAME * Math.max(oldLine.length, newLine.length)) return null;
  return out;
}

/**
 * Word highlights for runs of removed lines followed by added lines: the k-th
 * removed line is paired with the k-th added one. Keyed by row index in `rows`.
 */
export function intraLineHighlights(rows: readonly LineRow[], maxPairs = INTRA_LINE_MAX_PAIRS, budgetMs = INTRA_LINE_BUDGET_MS): Map<number, WordSegment[]> {
  const out = new Map<number, WordSegment[]>();
  const until = Date.now() + budgetMs;
  let pairs = 0;
  for (let i = 0; i < rows.length && pairs < maxPairs && Date.now() < until; ) {
    if (rows[i].type !== "del") {
      i++;
      continue;
    }
    const delStart = i;
    while (i < rows.length && rows[i].type === "del") i++;
    const addStart = i;
    while (i < rows.length && rows[i].type === "add") i++;
    const n = Math.min(addStart - delStart, i - addStart);
    for (let k = 0; k < n && pairs < maxPairs; k++, pairs++) {
      const w = diffWordsInLine(rows[delStart + k].text, rows[addStart + k].text);
      if (!w) continue;
      out.set(delStart + k, w.old);
      out.set(addStart + k, w.new);
    }
  }
  return out;
}
