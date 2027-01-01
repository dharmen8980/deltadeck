// Diff budgets and caps. Relative imports only: reached from tested modules.

import { KIB, MIB } from "../constants/units.ts";

/** Default time budget of one diff (ms); the diff gives up (null) beyond it. */
export const DIFF_TIMEOUT_MS = 1000;
/** Texts (base + shown) up to this many characters are first diffed in render, with SYNC_TIMEOUT_MS;
 * larger ones (or a sync diff that gives up) wait for an idle period. */
export const SYNC_MAX_CHARS = 256 * KIB;
export const SYNC_TIMEOUT_MS = 40;
/** unchanged lines kept around each change when a diff is collapsed */
export const CONTEXT_LINES = 3;

/** Lines longer than this are not word-diffed (cost, and little use). */
export const WORD_DIFF_MAX_CHARS = 4000;
export const WORD_DIFF_TIMEOUT_MS = 50;
/** a word diff keeping less than this share of the longer line unchanged is dropped */
export const WORD_DIFF_MIN_SAME = 0.3;
/** intraLineHighlights defaults: line pairs word-diffed, and their time budget (ms) */
export const INTRA_LINE_MAX_PAIRS = 1000;
export const INTRA_LINE_BUDGET_MS = 250;

/** Above this combined length the block diff is skipped (parsing alone gets slow). */
export const BLOCK_DIFF_MAX_CHARS = 2 * MIB;

/** Removed lines kept per run for the inline view; "Show changes" has them all. */
export const REMOVED_KEEP_LINES = 500;
/** lineMarks defaults (LineMarksOptions) */
export const LINE_MARKS_DEFAULTS = {
  budgetMs: 100,
  maxPairs: 2000,
  maxRunPairs: 400,
  maxLineChars: 1000,
  maxChangedLines: 20000,
};

/** rows shown by the banner's "Show changes" diff */
export const DIFF_MAX_ROWS = 4000;
/** the time budget of the diff of one review basket item */
export const REVIEW_DIFF_TIMEOUT_MS = 200;
