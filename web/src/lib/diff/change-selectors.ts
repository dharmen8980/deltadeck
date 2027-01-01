// CSS selectors of the "changed since you last looked" marks on screen (rehype-change-marks.ts,
// code-marks-dom.ts, the text viewer, the diff view). No imports.

/**
 * The marked changes on screen: highlighted blocks and removal markers, the first line of
 * each run of changed code lines (and a removal at its end), or diff hunks.
 */
export const CHANGE_NAV_TARGETS =
  ".markdown-body > [data-change], .markdown-body > .md-removed, .markdown-body > .md-removed-end, [data-change-hunk], [data-diff-hunk]";

/**
 * Marked changes on screen, in all views alike: highlighted markdown / .docx blocks and their
 * removal markers (rehype-change-marks.ts), marked code and text lines, the line a pure
 * removal is anchored on and the removal markers (code-marks-dom.ts, the text viewer).
 */
export const REVIEW_TARGETS =
  ".markdown-body > [data-change-lines], .markdown-body > [data-removed-before], .code-removed[data-removed-before], .code-lines .line[data-change], .code-lines .line[data-change-hunk], .text-line[data-change], .text-line[data-change-hunk]";
/** The first element of each change (keyboard: the current change is the first one below the header). */
export const REVIEW_FIRSTS = ".markdown-body > [data-change-lines], .markdown-body > [data-removed-before], [data-change-hunk]";
