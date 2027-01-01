// Basket items: one picked change of one file, clipped, with a stable id. Pure (no DOM, no React,
// no "@/" imports): unit tested with node --test.

import { fnv1a36 } from "../util/hash.ts";
import { hunkLine, type ReviewChangeKind, type ReviewHunk } from "./hunks.ts";

/** Lines of the before / after text kept per item. */
export const ITEM_MAX_LINES = 60;

/** Blank lines at both ends dropped, at most `max` lines kept; `more` = lines left out. */
export function clipLines(text: string, max = ITEM_MAX_LINES): { text: string; more: number } {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  let a = 0;
  let b = lines.length;
  while (a < b && !lines[a].trim()) a++;
  while (b > a && !lines[b - 1].trim()) b--;
  const kept = lines.slice(a, b);
  if (kept.length <= max) return { text: kept.join("\n"), more: 0 };
  return { text: kept.slice(0, max).join("\n"), more: kept.length - max };
}

export interface BasketItem {
  /** same change of the same file = same id (adding it twice keeps one) */
  id: string;
  path: string;
  /** the file's kind (markdown, docx, code, text) */
  fileKind: string;
  change: ReviewChangeKind;
  /** "Setup > Install", "Line 12-18 · Parser > parse" */
  location: string;
  /** for the order within a file */
  line: number;
  before: string;
  /** lines of the before text left out (ITEM_MAX_LINES) */
  beforeMore: number;
  after: string;
  afterMore: number;
  /** one line typed by the user */
  note: string;
}

/** Per hunk: how many earlier hunks have the same kind and text (tells identical changes of a file apart in ids). */
export function hunkOccurrences(hunks: readonly ReviewHunk[]): number[] {
  const seen = new Map<string, number>();
  return hunks.map((h) => {
    const k = `${h.kind}\u0000${h.beforeText}\u0000${h.afterText}`;
    const n = seen.get(k) ?? 0;
    seen.set(k, n + 1);
    return n;
  });
}

/** `occurrence`: hunkOccurrences of the hunk (0 for the first change with its text). */
export function basketItem(path: string, fileKind: string, h: ReviewHunk, location: string, occurrence = 0): BasketItem {
  const before = clipLines(h.beforeText);
  const after = clipLines(h.afterText);
  return {
    // Not from the location (it gains the symbol once the outline is known) nor the line (a later
    // edit above the change moves it): the same change keeps its id while it stays highlighted.
    id: `${path}\u0000${fileKind}\u0000${h.kind}\u0000${fnv1a36(`${h.beforeText}\u0000${h.afterText}`)}\u0000${occurrence}`,
    path,
    fileKind,
    change: h.kind,
    location,
    line: hunkLine(h),
    before: before.text,
    beforeMore: before.more,
    after: after.text,
    afterMore: after.more,
    note: "",
  };
}

/** Items by file (files in the order first added, items by position). */
export function groupByFile(items: readonly BasketItem[]): { path: string; items: BasketItem[] }[] {
  const by = new Map<string, BasketItem[]>();
  for (const it of items) {
    const list = by.get(it.path) ?? [];
    list.push(it);
    by.set(it.path, list);
  }
  return [...by].map(([path, list]) => ({ path, items: [...list].sort((a, b) => a.line - b.line) }));
}
