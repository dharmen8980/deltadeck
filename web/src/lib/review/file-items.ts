// A file's highlighted changes as review basket items: which kinds take part, their hunks, and the
// items with their locations. Relative `.ts` imports: unit tested with node --test.

import type { LineDiff } from "../diff/line-diff.ts";
import type { MarkdownBlockDiff } from "../diff/markdown-blocks.ts";
import { basketItem, hunkOccurrences, type BasketItem } from "./basket-item.ts";
import { lineHunks, markdownHunks, type ReviewHunk } from "./hunks.ts";
import { lineLocation, markdownLocation, type NamedSymbolRange } from "./location.ts";

/** Kinds whose highlighted changes can be put in the basket (the same in all of them). */
export const basketKind = (kind: string) => kind === "markdown" || kind === "docx" || kind === "code" || kind === "text";

/** The changes the views highlight: the block diff for markdown and .docx, the line diff for code and text. */
export function reviewHunksOf(kind: string, d: { lineDiff: LineDiff | null; markdownDiff: MarkdownBlockDiff | null }): ReviewHunk[] {
  if (kind === "markdown" || kind === "docx") return d.markdownDiff ? markdownHunks(d.markdownDiff) : [];
  if (kind === "code" || kind === "text") return d.lineDiff ? lineHunks(d.lineDiff) : [];
  return [];
}

/**
 * A file's hunks as basket items (`hunks`: all of the file's, for telling identical changes
 * apart). `symbols`: the code outline, when known (the location names the symbol).
 */
export function itemsFor(
  file: { path: string; kind: string },
  hunks: readonly ReviewHunk[],
  markdownDiff: MarkdownBlockDiff | null,
  symbols?: readonly NamedSymbolRange[] | null,
  currentText?: string | null,
): BasketItem[] {
  const occ = hunkOccurrences(hunks);
  const at = itemMaker(file, hunks, markdownDiff, symbols, currentText);
  return hunks.map((h, i) => at(i, occ[i]));
}

/** Makes the basket item of hunk i with its occurrence (the text is split once, for all of them). */
export function itemMaker(
  file: { path: string; kind: string },
  hunks: readonly ReviewHunk[],
  markdownDiff: MarkdownBlockDiff | null,
  symbols?: readonly NamedSymbolRange[] | null,
  currentText?: string | null,
): (i: number, occurrence: number) => BasketItem {
  const md = Boolean(markdownDiff && (file.kind === "markdown" || file.kind === "docx"));
  const lines = !md && symbols?.length && currentText ? currentText.split("\n") : null;
  const lineText = lines ? (n: number) => lines[n - 1] : undefined;
  return (i, occurrence) => {
    const h = hunks[i];
    const location = md ? markdownLocation(markdownDiff!.newBlocks, h) : lineLocation(h, symbols, lineText);
    return basketItem(file.path, file.kind, h, location, occurrence);
  };
}
