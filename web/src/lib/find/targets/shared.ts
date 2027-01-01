// What every search target shares: the interface the find bar drives (components/find/use-find.ts),
// the status it shows, and the helpers the DOM, lines and cells targets build on.

import { textRanges } from "../../diff/code-marks-dom.ts";
import { lowerBound } from "../../util/binary-search.ts";
import { shiftPos } from "../core.ts";
import type { FindQuery } from "../registry.ts";
import type { FindOutcome } from "../run.ts";

export interface FindStatus {
  total: number;
  capped: boolean;
  timedOut: boolean;
  error?: string;
  /** e.g. "Searched the first 32 MB" */
  note?: string;
  /** a newer search started meanwhile: ignore this one */
  stale?: boolean;
}

export interface FindTarget {
  search(q: FindQuery): Promise<FindStatus>;
  /** paint every match and make `index` current (-1: none); scroll it into view when `scroll` */
  show(index: number, scroll: boolean): void;
  /** the first match at or below the top of the page */
  firstVisible(): number;
  /** where match `index` is (to find the same place after the content changed) */
  posOf(index: number): FindMark;
  /** the first match at or after a place, followed through the edits since */
  indexAt(mark: FindMark): number;
  clear(): void;
  /** the content changed in the page (re-search); returns the stop */
  watch(onChange: () => void): () => void;
}

/** A place in the searched text, with that text (to follow it through an edit). */
export interface FindMark {
  pos: number;
  text: string;
}

export const NONE: FindStatus = { total: 0, capped: false, timedOut: false };

export function status(r: FindOutcome, note?: string): FindStatus {
  return { total: r.starts.length, capped: r.capped, timedOut: r.timedOut, error: r.error, note };
}

/** The first of the match offsets `starts` (in `text`) at or after `mark`, else the last one. */
export function indexAtMark(starts: readonly number[], mark: FindMark, text: string): number {
  const i = lowerBound(starts, shiftPos(mark.text, text, mark.pos));
  return i < starts.length ? i : starts.length - 1;
}

/**
 * DOM ranges of matches given as spans in their element's text: one element lookup per run of
 * matches `same` as the run's first (null where that element is not rendered).
 */
export function groupedRanges<M extends { start: number; end: number }>(
  matches: readonly M[],
  same: (a: M, b: M) => boolean,
  elementOf: (m: M) => HTMLElement | null,
): (Range | null)[] {
  const out: (Range | null)[] = new Array(matches.length).fill(null);
  let k = 0;
  while (k < matches.length) {
    let j = k;
    while (j < matches.length && same(matches[j], matches[k])) j++;
    const el = elementOf(matches[k]);
    if (el) {
      const rs = textRanges(el, matches.slice(k, j).map((m) => [m.start, m.end] as [number, number]));
      for (let i = 0; i < rs.length && k + i < j; i++) out[k + i] = rs[i];
    }
    k = j;
  }
  return out;
}

/** Observe content changes under `root`, coalesced. */
export function observe(root: HTMLElement, cb: () => void, delay: number): () => void {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const obs = new MutationObserver(() => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(cb, delay);
  });
  obs.observe(root, { childList: true, subtree: true, characterData: true });
  return () => {
    obs.disconnect();
    if (timer) clearTimeout(timer);
  };
}
