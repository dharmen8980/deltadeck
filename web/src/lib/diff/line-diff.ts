// Unified line diffs (jsdiff). Pure and framework-free so it can be unit tested with
// `node --test` and reused by any "compare" view. Keep it free of `@/` imports (relative `.ts` imports are fine).

import { diffLines } from "diff";
import { CONTEXT_LINES, DIFF_TIMEOUT_MS } from "./constants.ts";

export type LineRowType = "add" | "del" | "ctx" | "skip";

export interface LineRow {
  type: LineRowType;
  text: string;
  oldNo?: number;
  newNo?: number;
  /** skip rows: number of collapsed unchanged lines */
  count?: number;
  /** skip rows: index of the first collapsed row in the full (uncollapsed) rows */
  start?: number;
}

/** A maximal run of add/del rows; 1-based line numbers, *Lines may be 0. */
export interface LineHunk {
  oldStart: number;
  oldLines: number;
  newStart: number;
  newLines: number;
}

export interface LineDiff {
  rows: LineRow[];
  hunks: LineHunk[];
  added: number;
  removed: number;
}

/** CRLF/CR -> LF and a guaranteed trailing "\n" (a missing final newline is not reported as a change). */
export function normalizeText(s: string): string {
  const t = s.replace(/\r\n?/g, "\n");
  return t === "" || t.endsWith("\n") ? t : `${t}\n`;
}

export interface LineDiffOptions {
  timeoutMs?: number;
  maxEditLength?: number;
  /**
   * true: also fold lone CRs and ignore a missing final newline (normalizeText),
   * for "what changed" summaries. Default false: exact apart from CRLF -> LF, so a
   * save review still shows an added or removed trailing newline.
   */
  normalize?: boolean;
}

/** Full (uncollapsed) unified line diff. null = gave up (timeout / maxEditLength). */
export function diffLineRows(oldText: string, newText: string, opts: LineDiffOptions = {}): LineDiff | null {
  const prep = opts.normalize ? normalizeText : (s: string) => s.replace(/\r\n/g, "\n");
  const parts = diffLines(prep(oldText), prep(newText), {
    timeout: opts.timeoutMs ?? DIFF_TIMEOUT_MS,
    maxEditLength: opts.maxEditLength,
  });
  if (!parts) return null;
  const rows: LineRow[] = [];
  let o = 1;
  let n = 1;
  let added = 0;
  let removed = 0;
  for (const p of parts) {
    if (!p.value) continue;
    const lines = p.value.endsWith("\n") ? p.value.slice(0, -1).split("\n") : p.value.split("\n");
    for (const text of lines) {
      if (p.added) {
        rows.push({ type: "add", text, newNo: n++ });
        added++;
      } else if (p.removed) {
        rows.push({ type: "del", text, oldNo: o++ });
        removed++;
      } else rows.push({ type: "ctx", text, oldNo: o++, newNo: n++ });
    }
  }
  // Hunks: maximal runs of changed rows. `o`/`n` track the next line numbers.
  const hunks: LineHunk[] = [];
  let cur: LineHunk | null = null;
  o = 1;
  n = 1;
  for (const r of rows) {
    if (r.type === "ctx") {
      cur = null;
      o++;
      n++;
      continue;
    }
    if (!cur) {
      cur = { oldStart: o, oldLines: 0, newStart: n, newLines: 0 };
      hunks.push(cur);
    }
    if (r.type === "del") {
      cur.oldLines++;
      o++;
    } else {
      cur.newLines++;
      n++;
    }
  }
  return { rows, hunks, added, removed };
}

/** true when the changed lines only differ in whitespace (incl. blank lines added or removed). */
export function onlyWhitespaceChanged(d: LineDiff): boolean {
  // Per run of changes, so a moved line is not mistaken for a whitespace change.
  let del = "";
  let add = "";
  for (const r of d.rows) {
    if (r.type === "del") del += r.text.replace(/\s+/g, "");
    else if (r.type === "add") add += r.text.replace(/\s+/g, "");
    else if (r.type === "ctx") {
      if (del !== add) return false;
      del = add = "";
    }
  }
  return del === add;
}

/**
 * Lines of the new text by kind, as the code view marks them: in each run of
 * changes the k-th removed line pairs with the k-th added one (modified), like
 * the block diff pairs blocks; the rest are added or removed.
 */
export function lineChangeCounts(d: LineDiff): { added: number; modified: number; removed: number } {
  const out = { added: 0, modified: 0, removed: 0 };
  let del = 0;
  let add = 0;
  const flush = () => {
    const m = Math.min(del, add);
    out.modified += m;
    out.added += add - m;
    out.removed += del - m;
    del = add = 0;
  };
  for (const r of d.rows) {
    if (r.type === "del") del++;
    else if (r.type === "add") add++;
    else flush();
  }
  flush();
  return out;
}

/** Collapse runs of unchanged lines, keeping `context` lines around changes. */
export function collapseContext(rows: LineRow[], context = CONTEXT_LINES): LineRow[] {
  const keep = new Array<boolean>(rows.length).fill(false);
  rows.forEach((r, i) => {
    if (r.type !== "add" && r.type !== "del") return;
    for (let j = Math.max(0, i - context); j <= Math.min(rows.length - 1, i + context); j++) keep[j] = true;
  });
  const out: LineRow[] = [];
  let skipped = 0;
  let start = 0;
  rows.forEach((r, i) => {
    if (keep[i]) {
      if (skipped) out.push({ type: "skip", text: "", count: skipped, start });
      skipped = 0;
      out.push(r);
    } else {
      if (!skipped) start = r.type === "skip" ? (r.start ?? i) : i;
      skipped += r.type === "skip" ? (r.count ?? 0) : 1;
    }
  });
  if (skipped) out.push({ type: "skip", text: "", count: skipped, start });
  return out;
}
