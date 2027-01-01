// The order in which a text is highlighted (lib/shiki.ts highlightLines): the lines on screen
// first, then the rest in slices of about SLICE_MS of work, yielding to the page in between.
// No `@/` imports: unit tested with node --test.

import type { LineSpan } from "./code-window.ts";

/** About a screenful: the lines highlighted before the page gets a turn. */
export const FIRST_LINES = 100;
/** Lines tokenized above a provisional window, so a construct opened just above it is seen. */
export const CONTEXT_LINES = 50;
/** Work per slice after the first, in ms. */
export const SLICE_MS = 8;

export interface HighlightPlan {
  /** Lines of the first in-order chunk (from line 0). */
  firstChunk: number;
  /**
   * Lines `start`-`end`, tokenized from line `from` with a fresh grammar state: the screen far
   * down a text gets its colours before the in-order pass reaches it (which then replaces them,
   * so the result is still that of the whole text). Null when the screen is near the top.
   */
  provisional: { from: number; start: number; end: number } | null;
}

/** What to highlight first, given `total` lines and the ones on screen (null: not known). */
export function planHighlight(
  total: number,
  visible: LineSpan | null,
  firstLines = FIRST_LINES,
  context = CONTEXT_LINES,
): HighlightPlan {
  const first = Math.min(total, firstLines);
  if (!visible || total <= 0) return { firstChunk: first, provisional: null };
  const end = Math.min(total - 1, Math.max(visible.end, visible.start + firstLines - 1));
  // near the top, the in-order chunk takes in the screen
  if (end < 2 * firstLines) return { firstChunk: Math.min(total, Math.max(first, visible.end + 1)), provisional: null };
  return { firstChunk: first, provisional: { from: Math.max(0, visible.start - context), start: visible.start, end } };
}

/**
 * Lines for the next slice: what took `prevMs` for `prevLines`, scaled to `budgetMs`, changing
 * by at most half or double per slice (one slow line, or a grammar's first regex compiles, does
 * not swing it), within [min, max].
 */
export function nextChunkLines(prevLines: number, prevMs: number, budgetMs = SLICE_MS, min = 10, max = 2000): number {
  const target = prevMs > 0 ? (prevLines * budgetMs) / prevMs : prevLines * 2;
  const n = Math.min(prevLines * 2, Math.max(prevLines / 2, target));
  return Math.max(min, Math.min(max, Math.floor(n)));
}
