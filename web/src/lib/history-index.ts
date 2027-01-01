// Can the header's Back / Forward go anywhere? The History API does not say, so each entry the
// app pushes carries its position (history.state.ddIdx) and we remember the furthest one; the
// Navigation API answers directly where the browser has it. Pure (tested in test/history-index.test.ts);
// hooks/use-route.ts keeps the position.

import { HISTORY_STATE_KEYS } from "./constants/storage-keys.ts";

export const IDX_KEY = HISTORY_STATE_KEYS.index;

export interface HistoryPos {
  /** position of the current entry (the first entry the app saw is 0) */
  idx: number;
  /** furthest position reachable with Forward */
  max: number;
}

/** The position stored in an entry's state, or null when the app did not stamp it. */
export function idxOf(state: unknown): number | null {
  if (typeof state !== "object" || state === null) return null;
  const v = (state as Record<string, unknown>)[IDX_KEY];
  return typeof v === "number" && Number.isInteger(v) && v >= 0 ? v : null;
}

/** The state to store with an entry at `idx` (Next's patched pushState adds its own fields). */
export function stateFor(idx: number): Record<string, number> {
  return { [IDX_KEY]: idx };
}

/** A new entry after the current one: everything forward of it is gone. */
export function pushed(pos: HistoryPos): HistoryPos {
  return { idx: pos.idx + 1, max: pos.idx + 1 };
}

/** Moved to an existing entry (Back, Forward, or a jump from the browser's history menu). */
export function popped(pos: HistoryPos, idx: number): HistoryPos {
  return { idx, max: Math.max(pos.max, idx) };
}

export interface NavigationLike {
  canGoBack?: boolean;
  canGoForward?: boolean;
}

/** Whether Back / Forward can go anywhere; the Navigation API's answer wins when there is one. */
export function canGo(pos: HistoryPos, nav?: NavigationLike | null): { back: boolean; forward: boolean } {
  if (nav && typeof nav.canGoBack === "boolean" && typeof nav.canGoForward === "boolean") {
    return { back: nav.canGoBack, forward: nav.canGoForward };
  }
  return { back: pos.idx > 0, forward: pos.idx < pos.max };
}
