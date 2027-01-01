// Where a review hunk is: the headings above a markdown change, the line range and enclosing
// symbols of a code change. Pure (no DOM, no React, no "@/" imports): unit tested with node --test.

import type { MdBlock } from "../diff/markdown-blocks.ts";
import { indentWidth } from "../util/indent.ts";
import type { ReviewHunk } from "./hunks.ts";

/** Level and text of a heading block (ATX or setext). */
function headingOf(b: MdBlock): { depth: number; text: string } | null {
  if (b.type !== "heading") return null;
  const atx = /^(#{1,6})[ \t]+(.*?)(?:[ \t]+#+)?[ \t]*$/.exec(b.text.split("\n")[0]) ?? /^(#{1,6})()$/.exec(b.text.trim());
  if (atx) return { depth: atx[1].length, text: atx[2].trim() };
  const lines = b.text.split("\n");
  const under = lines[lines.length - 1].trim();
  if (lines.length < 2 || !/^(=+|-+)$/.test(under)) return null;
  return { depth: under.startsWith("=") ? 1 : 2, text: lines.slice(0, -1).join(" ").trim() };
}

/**
 * The headings a markdown line sits under, outermost first ("Setup", "Install"). A heading
 * on `line` itself counts; `line` null = after the last block.
 */
export function headingPath(blocks: readonly MdBlock[], line: number | null): string[] {
  const stack: { depth: number; text: string }[] = [];
  for (const b of blocks) {
    if (line !== null && b.startLine > line) break;
    const h = headingOf(b);
    if (!h) continue;
    while (stack.length && stack[stack.length - 1].depth >= h.depth) stack.pop();
    stack.push(h);
  }
  return stack.map((h) => h.text).filter(Boolean);
}

/** What enclosingSymbols needs of an outline entry (lib/outline FlatSymbol, preorder). */
export interface NamedSymbolRange {
  name: string;
  line: number;
  endLine?: number;
  depth: number;
}

/**
 * The symbols containing all of `lines`, outermost first. Symbols without an end line extend
 * to the line before the next one at the same or a shallower depth (as changedSymbols).
 */
export function enclosingSymbols(flat: readonly NamedSymbolRange[], lines: readonly number[]): string[] {
  return enclosing(flat, lines).map((s) => s.name);
}

function enclosing(flat: readonly NamedSymbolRange[], lines: readonly number[]): NamedSymbolRange[] {
  if (!lines.length) return [];
  const ends = new Array<number>(flat.length).fill(Number.POSITIVE_INFINITY);
  const open: number[] = [];
  for (let i = 0; i < flat.length; i++) {
    while (open.length && flat[open[open.length - 1]].depth >= flat[i].depth) ends[open.pop()!] = flat[i].line - 1;
    open.push(i);
  }
  const lo = Math.min(...lines);
  const hi = Math.max(...lines);
  const out: NamedSymbolRange[] = [];
  // A member without an end line ends with its parent at the latest.
  const parents: { depth: number; end: number }[] = [];
  for (let i = 0; i < flat.length; i++) {
    const s = flat[i];
    while (parents.length && parents[parents.length - 1].depth >= s.depth) parents.pop();
    const cap = parents.length ? parents[parents.length - 1].end : Number.POSITIVE_INFINITY;
    const end = Math.max(s.line, s.endLine ?? Math.min(ends[i], cap));
    parents.push({ depth: s.depth, end });
    if (s.line <= lo && end >= hi) out.push(s);
  }
  return out.sort((a, b) => a.depth - b.depth);
}

/** "Setup > Install" for a markdown hunk ("start of the document" above the first heading). */
export function markdownLocation(blocks: readonly MdBlock[], h: ReviewHunk): string {
  const path = headingPath(blocks, h.start ?? (h.removedBefore != null ? h.removedBefore - 1 : null));
  return path.length ? path.join(" > ") : "start of the document";
}

/**
 * "L12-18 · Parser > parse" for a line hunk (the symbol part when an outline is known). With
 * `lineText` (1-based lines of the current text), a removal right after a symbol's last line is
 * in it when the removed text is indented deeper than the symbol's first line (a body's tail).
 */
export function lineLocation(
  h: ReviewHunk,
  symbols?: readonly NamedSymbolRange[] | null,
  lineText?: (n: number) => string | undefined,
): string {
  let where: string;
  let lines: number[];
  if (h.start !== null && h.end !== null) {
    where = h.start === h.end ? `Line ${h.start}` : `Line ${h.start}-${h.end}`;
    lines = [h.start, h.end];
  } else if (h.removedBefore != null) {
    where = `removed before line ${h.removedBefore}`;
    lines = h.removedBefore > 1 ? [h.removedBefore - 1, h.removedBefore] : [h.removedBefore];
  } else {
    where = "removed at the end";
    lines = [];
  }
  let sym = symbols?.length ? enclosingSymbols(symbols, lines) : [];
  const first = h.beforeText.split("\n").find((l) => l.trim());
  if (symbols?.length && lineText && h.start === null && h.removedBefore != null && h.removedBefore > 1 && first !== undefined) {
    const deep = indentWidth(first);
    const inside: string[] = [];
    for (const s of enclosing(symbols, [h.removedBefore - 1])) {
      const head = lineText(s.line);
      if (head === undefined || indentWidth(head) >= deep) break;
      inside.push(s.name);
    }
    if (inside.length > sym.length) sym = inside;
  }
  return sym.length ? `${where} · ${sym.join(" > ")}` : where;
}
