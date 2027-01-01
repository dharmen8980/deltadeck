// Review basket: changes picked while reviewing, turned into one prompt for an AI agent.
// The hunks are the very changes the views highlight (the banner's diffs: the block diff for
// markdown and .docx, the line diff for code and text), so an item is what the user saw marked.
// Pure (no DOM, no React, no "@/" imports): unit tested with node --test.

import type { LineDiff } from "../diff/line-diff.ts";
import type { MarkdownBlockDiff, MdBlock } from "../diff/markdown-blocks.ts";

export type ReviewChangeKind = "added" | "modified" | "removed";

/** One highlighted change: a changed block (markdown) or run of changed lines (code), or a removal marker. */
export interface ReviewHunk {
  kind: ReviewChangeKind;
  /** first and last line in the current version (markdown: the block's source lines); null for a pure removal */
  start: number | null;
  end: number | null;
  /**
   * The current-version line a removal marker of this hunk sits before (null: after the last
   * line); undefined when the hunk shows no removal marker.
   */
  removedBefore?: number | null;
  beforeText: string;
  afterText: string;
}

/** The hunks of a markdown (or .docx) block diff: each highlighted block, and each removal marker (blockMarks groups). */
export function markdownHunks(d: MarkdownBlockDiff): ReviewHunk[] {
  const out: ReviewHunk[] = [];
  const removed = new Map<number, MdBlock[]>();
  for (const c of d.changes) {
    if (c.kind === "removed") {
      const at = c.before ?? d.newBlocks.length;
      const list = removed.get(at) ?? [];
      if (c.oldBlock) list.push(c.oldBlock);
      removed.set(at, list);
    } else if (c.newBlock) {
      out.push({
        kind: c.kind,
        start: c.newBlock.startLine,
        end: c.newBlock.endLine,
        beforeText: c.kind === "modified" ? (c.oldBlock?.text ?? "") : "",
        afterText: c.newBlock.text,
      });
    }
  }
  for (const [at, blocks] of removed) {
    out.push({
      kind: "removed",
      start: null,
      end: null,
      removedBefore: at < d.newBlocks.length ? d.newBlocks[at].startLine : null,
      beforeText: blocks.map((b) => b.text).join("\n\n"),
      afterText: "",
    });
  }
  return out.sort((a, b) => hunkLine(a) - hunkLine(b));
}

/**
 * The hunks of a line diff (code and text): each run of changes, as lib/diff/line-marks.ts marks it
 * (its removal marker, if any, sits after the run's last new line).
 */
export function lineHunks(d: LineDiff): ReviewHunk[] {
  const out: ReviewHunk[] = [];
  const rows = d.rows;
  let lineCount = 0;
  for (const r of rows) if (r.type === "ctx" || r.type === "add") lineCount++;
  let nextNew = 1;
  for (let i = 0; i < rows.length; ) {
    const r = rows[i];
    if (r.type !== "del" && r.type !== "add") {
      if (r.newNo !== undefined) nextNew = r.newNo + 1;
      i++;
      continue;
    }
    const dels: string[] = [];
    const adds: string[] = [];
    let first: number | null = null;
    let last: number | null = null;
    for (; i < rows.length && (rows[i].type === "del" || rows[i].type === "add"); i++) {
      const x = rows[i];
      if (x.type === "del") dels.push(x.text);
      else {
        const n = x.newNo ?? nextNew;
        adds.push(x.text);
        first ??= n;
        last = n;
        nextNew = n + 1;
      }
    }
    const h: ReviewHunk = {
      kind: !adds.length ? "removed" : !dels.length ? "added" : "modified",
      start: first,
      end: last,
      beforeText: dels.join("\n"),
      afterText: adds.join("\n"),
    };
    if (dels.length > adds.length) h.removedBefore = nextNew > lineCount ? null : nextNew;
    out.push(h);
  }
  return out;
}

/** The line a hunk is at (sorting, location): its first line, the line its removal sits before, or after the end. */
export function hunkLine(h: ReviewHunk): number {
  return h.start ?? h.removedBefore ?? Number.MAX_SAFE_INTEGER;
}

/** What a marked element on screen says about its change. */
export type HunkTarget =
  /** a highlighted markdown block: its source lines */
  | { lines: [number, number] }
  /** a marked code line (or the unchanged line a pure removal is anchored on) */
  | { line: number }
  /** a removal marker: the line it sits before, null at the end */
  | { removedBefore: number | null };

/** The index of the hunk of a marked element, or -1. */
export function findHunk(hunks: readonly ReviewHunk[], t: HunkTarget): number {
  if ("lines" in t) {
    const [s, e] = t.lines;
    return hunks.findIndex((h) => h.start !== null && h.end !== null && h.start <= e && h.end >= s);
  }
  if ("line" in t) {
    const i = hunks.findIndex((h) => h.start !== null && h.end !== null && h.start <= t.line && h.end >= t.line);
    if (i >= 0) return i;
    return hunks.findIndex((h) => h.start === null && h.removedBefore === t.line);
  }
  return hunks.findIndex((h) => h.removedBefore !== undefined && h.removedBefore === t.removedBefore);
}

/**
 * findHunk for many elements: the same answers from maps built once (O(lines of the hunks)),
 * for marking every change on screen without a scan per element.
 */
export function hunkFinder(hunks: readonly ReviewHunk[]): (t: HunkTarget) => number {
  const byLine = new Map<number, number>();
  const pureRemovalAt = new Map<number, number>();
  const byRemoval = new Map<number | null, number>();
  hunks.forEach((h, i) => {
    if (h.start !== null && h.end !== null) {
      for (let n = h.start; n <= h.end; n++) if (!byLine.has(n)) byLine.set(n, i);
    } else if (h.removedBefore != null && !pureRemovalAt.has(h.removedBefore)) pureRemovalAt.set(h.removedBefore, i);
    if (h.removedBefore !== undefined && !byRemoval.has(h.removedBefore)) byRemoval.set(h.removedBefore, i);
  });
  return (t) => {
    if ("lines" in t) {
      let best = -1;
      for (let n = t.lines[0]; n <= t.lines[1]; n++) {
        const i = byLine.get(n);
        if (i !== undefined && (best < 0 || i < best)) best = i;
      }
      return best;
    }
    if ("line" in t) return byLine.get(t.line) ?? pureRemovalAt.get(t.line) ?? -1;
    return byRemoval.get(t.removedBefore) ?? -1;
  };
}
