// The outline as a flat list for the panel: preorder, with depth and parent, and the symbol
// containing a line.

import { lowerBoundBy } from "../util/binary-search.ts";
import type { OutlineSymbol } from "./common.ts";

export interface FlatSymbol {
  id: string;
  name: string;
  kind: OutlineSymbol["kind"];
  line: number;
  endLine?: number;
  depth: number;
  parent: number;
  hasChildren: boolean;
}

export function flattenOutline(symbols: OutlineSymbol[]): FlatSymbol[] {
  const out: FlatSymbol[] = [];
  const walk = (list: OutlineSymbol[], depth: number, parent: number) => {
    for (const s of list) {
      const idx = out.length;
      out.push({
        id: `o${idx}`,
        name: s.name,
        kind: s.kind,
        line: s.line,
        endLine: s.endLine,
        depth,
        parent,
        hasChildren: s.children.length > 0,
      });
      walk(s.children, depth + 1, idx);
    }
  };
  walk(symbols, 0, -1);
  return out;
}

/** Entries sorted by line (stable: preorder for ties), for activeSymbol(). */
export function byLine(flat: FlatSymbol[]): number[] {
  return flat.map((_, i) => i).sort((a, b) => flat[a].line - flat[b].line || a - b);
}

/**
 * The innermost symbol containing `line`: binary search for the last one
 * starting at or before it, then up the parents while it already ended. In a
 * gap between top-level symbols, the one above.
 */
export function activeSymbol(flat: FlatSymbol[], order: number[], line: number): number {
  const found = lowerBoundBy(order.length, (i) => flat[order[i]].line <= line) - 1;
  if (found === -1) return -1;
  // past the end of everything around it: the outermost of them (the nearest top-level symbol above)
  let idx = order[found];
  while (flat[idx].endLine !== undefined && flat[idx].endLine! < line && flat[idx].parent !== -1) idx = flat[idx].parent;
  return idx;
}
