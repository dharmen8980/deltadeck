// "What changed" summary of a changed file (the banner's and the What's new feed's detail).
// Relative imports only (unit tested with node --test).

import { DIFF_TIMEOUT_MS } from "./constants.ts";
import { diffLineRows, lineChangeCounts, normalizeText, onlyWhitespaceChanged, type LineDiff } from "./line-diff.ts";
import { diffMarkdownBlocks, sectionCount, type MarkdownBlockDiff } from "./markdown-blocks.ts";

/**
 * Both diffs of a changed file, as the banner and the What's new feed compute them.
 * `timeoutMs` is the budget of each of the two diffs (the feed uses a smaller one).
 */
export function diffVersions(
  oldText: string,
  newText: string,
  markdown: boolean,
  opts: { timeoutMs?: number } = {},
): { lineDiff: LineDiff | null; markdownDiff: MarkdownBlockDiff | null } {
  const timeoutMs = opts.timeoutMs ?? DIFF_TIMEOUT_MS;
  const lineDiff = diffLineRows(oldText, newText, { timeoutMs, normalize: true });
  // The block diff is skipped when the line diff already gave up.
  const markdownDiff = lineDiff && markdown ? diffMarkdownBlocks(oldText, newText, { timeoutMs }) : null;
  return { lineDiff, markdownDiff };
}

/** What changed, most specific first (the banner's and the feed's detail text). */
export type ChangeSummary =
  | { type: "blocks"; total: number; added: number; modified: number; removed: number }
  | {
      type: "lines";
      changes: number;
      added: number;
      removed: number;
      /** lines by kind, for kinds marked line by line in place (ChangeSummaryInput.lineMarks) */
      kinds?: { added: number; modified: number; removed: number };
    }
  /** `kinds` as for "lines" (the line marks show whitespace changes too) */
  | { type: "whitespace"; kinds?: { added: number; modified: number; removed: number } }
  /** same text under a new mtime (touched, regenerated) */
  | { type: "same" }
  /** both texts known but the diff gave up */
  | { type: "too-many" }
  /** never viewed, modified after the folder's history started (change-rules isNewSince) */
  | { type: "new" }
  /**
   * no text to compare. For text-like kinds: `tooLarge` when the current file is over the
   * fetch limit, else `noCopy` when no earlier copy was saved.
   */
  | { type: "size"; delta: number; noCopy: boolean; tooLarge: boolean };

export interface ChangeSummaryInput {
  markdown: boolean;
  /** the kind's text is fetched and snapshotted (change-rules TEXT_KINDS) */
  textKind: boolean;
  baseText: string | null;
  currentText: string | null;
  lineDiff: LineDiff | null;
  markdownDiff: MarkdownBlockDiff | null;
  /** current size - base size */
  sizeDelta: number;
  /** the current file is over the fetch limit (CONTENT_MAX), so its text was not read */
  tooLarge?: boolean;
  /** the kind is marked line by line in place (change-rules hasLineMarks): count lines by kind */
  lineMarks?: boolean;
}

export function summarizeChange(s: ChangeSummaryInput): ChangeSummary {
  const { markdownDiff, lineDiff, baseText, currentText } = s;
  if (s.markdown && markdownDiff && sectionCount(markdownDiff) > 0) {
    return { type: "blocks", total: sectionCount(markdownDiff), ...markdownDiff.counts };
  }
  if (lineDiff) {
    // diffVersions normalizes: no hunks means the same text.
    if (!lineDiff.hunks.length) return { type: "same" };
    const kinds = s.lineMarks && !s.markdown ? { kinds: lineChangeCounts(lineDiff) } : {};
    if (onlyWhitespaceChanged(lineDiff)) return { type: "whitespace", ...kinds };
    return { type: "lines", changes: lineDiff.hunks.length, added: lineDiff.added, removed: lineDiff.removed, ...kinds };
  }
  if (baseText !== null && currentText !== null) {
    return normalizeText(baseText) === normalizeText(currentText) ? { type: "same" } : { type: "too-many" };
  }
  const tooLarge = s.textKind && Boolean(s.tooLarge);
  return { type: "size", delta: s.sizeDelta, noCopy: s.textKind && !tooLarge && baseText === null, tooLarge };
}
