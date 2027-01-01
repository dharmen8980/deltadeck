// Top-level markdown block diff (the same parser react-markdown uses). Relative imports only
// (unit tested with node --test).

import { diffArrays } from "diff";
import { fromMarkdown } from "mdast-util-from-markdown";
import { gfm } from "micromark-extension-gfm";
import { gfmFromMarkdown } from "mdast-util-gfm";
import { BLOCK_DIFF_MAX_CHARS, DIFF_TIMEOUT_MS } from "./constants.ts";
import { normalizeText } from "./line-diff.ts";

export interface MdBlock {
  index: number;
  /** mdast node type: heading, paragraph, code, table, list, html, blockquote, thematicBreak, ... */
  type: string;
  /** 1-based, inclusive */
  startLine: number;
  endLine: number;
  /** source slice, trailing whitespace stripped per line (the comparison key) */
  text: string;
}

export type BlockChangeKind = "added" | "modified" | "removed";

export interface BlockChange {
  kind: BlockChangeKind;
  /** modified, removed */
  oldBlock?: MdBlock;
  /** added, modified */
  newBlock?: MdBlock;
  /** removed only: index in newBlocks of the block it sits before (newBlocks.length = at the end) */
  before?: number;
}

export interface MarkdownBlockDiff {
  oldBlocks: MdBlock[];
  newBlocks: MdBlock[];
  changes: BlockChange[];
  counts: { added: number; modified: number; removed: number };
}

/** Blocks that render elsewhere (footnotes) or nowhere (link definitions). */
const SKIP_BLOCKS = new Set(["definition", "footnoteDefinition"]);

/** Top-level blocks via mdast-util-from-markdown + GFM (the same parser react-markdown uses). */
export function splitMarkdownBlocks(text: string): MdBlock[] {
  const src = normalizeText(text);
  const tree = fromMarkdown(src, { extensions: [gfm()], mdastExtensions: [gfmFromMarkdown()] });
  const out: MdBlock[] = [];
  for (const node of tree.children) {
    const pos = node.position;
    if (SKIP_BLOCKS.has(node.type) || !pos || pos.start.offset == null || pos.end.offset == null) continue;
    const slice = src
      .slice(pos.start.offset, pos.end.offset)
      .split("\n")
      .map((l) => l.replace(/\s+$/, ""))
      .join("\n");
    out.push({ index: out.length, type: node.type, startLine: pos.start.line, endLine: pos.end.line, text: slice });
  }
  return out;
}

/** null = gave up: texts too large, or the diff ran out of time / edit length. */
export function diffMarkdownBlocks(
  oldText: string,
  newText: string,
  opts: { timeoutMs?: number; maxEditLength?: number; maxChars?: number } = {},
): MarkdownBlockDiff | null {
  if (oldText.length + newText.length > (opts.maxChars ?? BLOCK_DIFF_MAX_CHARS)) return null;
  const oldBlocks = splitMarkdownBlocks(oldText);
  const newBlocks = splitMarkdownBlocks(newText);
  const parts = diffArrays(
    oldBlocks.map((b) => b.text),
    newBlocks.map((b) => b.text),
    { timeout: opts.timeoutMs ?? DIFF_TIMEOUT_MS, maxEditLength: opts.maxEditLength },
  );
  if (!parts) return null;
  const changes: BlockChange[] = [];
  let oi = 0;
  let ni = 0;
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    if (!p.added && !p.removed) {
      oi += p.count ?? p.value.length;
      ni += p.count ?? p.value.length;
      continue;
    }
    // A removed run next to an added run (either order) is a replace group.
    const next = parts[i + 1];
    let r = 0;
    let a = 0;
    if (next && (next.added || next.removed) && next.added !== p.added) {
      r = p.removed ? p.value.length : next.value.length;
      a = p.added ? p.value.length : next.value.length;
      i++;
    } else if (p.removed) r = p.value.length;
    else a = p.value.length;
    const pairs = Math.min(r, a);
    for (let k = 0; k < pairs; k++) changes.push({ kind: "modified", oldBlock: oldBlocks[oi + k], newBlock: newBlocks[ni + k] });
    for (let k = pairs; k < a; k++) changes.push({ kind: "added", newBlock: newBlocks[ni + k] });
    for (let k = pairs; k < r; k++) changes.push({ kind: "removed", oldBlock: oldBlocks[oi + k], before: ni + a });
    oi += r;
    ni += a;
  }
  const counts = { added: 0, modified: 0, removed: 0 };
  for (const c of changes) counts[c.kind]++;
  return { oldBlocks, newBlocks, changes, counts };
}

/** added + modified + removed */
export function sectionCount(d: MarkdownBlockDiff): number {
  return d.counts.added + d.counts.modified + d.counts.removed;
}

/** What the renderer needs: line ranges in the NEW text, plus removal anchors. */
export interface ChangeMarks {
  /** sorted by start */
  ranges: { start: number; end: number; kind: "added" | "modified" }[];
  /** beforeLine null = after the last block */
  removed: { beforeLine: number | null; count: number }[];
}

export function blockMarks(d: MarkdownBlockDiff): ChangeMarks {
  const ranges: ChangeMarks["ranges"] = [];
  const removedBy = new Map<number, number>();
  for (const c of d.changes) {
    if (c.kind === "removed") removedBy.set(c.before ?? d.newBlocks.length, (removedBy.get(c.before ?? d.newBlocks.length) ?? 0) + 1);
    else if (c.newBlock) ranges.push({ start: c.newBlock.startLine, end: c.newBlock.endLine, kind: c.kind });
  }
  ranges.sort((a, b) => a.start - b.start);
  const removed = [...removedBy]
    .sort((a, b) => a[0] - b[0])
    .map(([before, count]) => ({ beforeLine: before < d.newBlocks.length ? d.newBlocks[before].startLine : null, count }));
  return { ranges, removed };
}
