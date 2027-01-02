"use client";

import { useEffect, useState } from "react";
import { clampedOffset, type TablePage } from "@/lib/layout/table-pager";

/**
 * Which page of a table preview to load: back to the first page whenever `resetKey` (the file,
 * the sheet) changes. `target` is a 1-based data row to scroll to and highlight ("Go to row").
 * `nonce` changes on every `go`, so asking for the same page again (after a failed request)
 * refetches it and going to the same row again scrolls to it again.
 */
export function usePageOffset(resetKey: string) {
  const [state, setState] = useState({ key: resetKey, offset: 0, target: null as number | null, nonce: 0 });
  const cur = state.key === resetKey ? state : { key: resetKey, offset: 0, target: null, nonce: state.nonce };
  const go = (offset: number, target: number | null = null) =>
    setState((s) => ({ key: resetKey, offset, target, nonce: s.nonce + 1 }));
  return { offset: cur.offset, target: cur.target, nonce: cur.nonce, go };
}

/**
 * Follow-ups once a page has loaded: a page past the end (the file shrank on disk while it was
 * viewed) loads the last one instead, and a "Go to row" target the page does not hold (a page cut
 * short by the cell caps) loads the page starting at it.
 */
export function usePageFollowUp(
  page: TablePage | null,
  loading: boolean,
  offset: number,
  target: number | null,
  go: (offset: number, target?: number | null) => void,
) {
  const current = page && !loading && page.offset === offset ? page : null;
  useEffect(() => {
    if (!current) return;
    const clamped = clampedOffset(current);
    if (clamped !== null && clamped !== current.offset) {
      go(clamped);
    } else if (
      target !== null &&
      (target <= current.offset || target > current.offset + current.count) &&
      target <= current.total &&
      target - 1 !== current.offset
    ) {
      go(target - 1, target);
    }
    // `go` is a new function each render; the page and target decide
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current?.offset, current?.count, current?.total, current?.estimated, target]);
}

