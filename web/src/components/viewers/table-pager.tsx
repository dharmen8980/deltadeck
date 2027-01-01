"use client";

import { useEffect, useId, useState, type FormEvent, type ReactNode } from "react";
import { ChevronLeftIcon, ChevronRightIcon, ChevronsLeftIcon, ChevronsRightIcon, LoaderCircleIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { errorMessage, type TablePageResponse } from "@/lib/api";
import { clampedOffset, clampRow, offsetForRow, pagerLabel, pagerState, type TablePage } from "@/lib/layout/table-pager";

export function tablePage(data: TablePageResponse & { total_estimated?: boolean }): TablePage {
  return {
    offset: data.offset,
    count: data.rows.length,
    total: data.total_rows,
    estimated: !!data.total_estimated,
    hasMore: data.has_more,
    pageSize: data.page_size,
  };
}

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

/** Pages of a CSV / xlsx preview: "Rows 5,001–10,000 of 48,213", first/prev/next/last, go to row. */
export function TablePager({
  page,
  loading,
  error,
  go,
}: {
  page: TablePage;
  loading: boolean;
  error: unknown;
  go: (offset: number, target?: number | null) => void;
}) {
  const s = pagerState(page);
  const [row, setRow] = useState("");
  const inputId = useId();
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const n = Math.floor(Number(row));
    if (!row.trim() || !Number.isFinite(n) || n < 1) return;
    const target = clampRow(n, page);
    go(offsetForRow(target, page), target);
  };
  const nav = (label: string, to: number | null, icon: ReactNode) => (
    <Button
      type="button"
      size="icon-sm"
      variant="outline"
      aria-label={label}
      title={label}
      disabled={to === null || loading}
      onClick={() => to !== null && go(to)}
    >
      {icon}
    </Button>
  );
  return (
    <nav aria-label="Table pages" className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
      <span aria-live="polite" className="tabular-nums">
        {pagerLabel(page)}
      </span>
      {loading ? <LoaderCircleIcon className="size-3.5 animate-spin" aria-label="Loading" /> : null}
      {error ? <span className="text-destructive">{errorMessage(error)}</span> : null}
      {s.paged ? (
        <div className="ml-auto flex flex-wrap items-center gap-1">
          {nav("First page", s.first, <ChevronsLeftIcon />)}
          {nav("Previous page", s.prev, <ChevronLeftIcon />)}
          {nav("Next page", s.next, <ChevronRightIcon />)}
          {page.estimated ? null : nav("Last page", s.last, <ChevronsRightIcon />)}
          <form onSubmit={submit} className="ml-1 flex items-center gap-1">
            <label htmlFor={inputId} className="sr-only">
              Go to row
            </label>
            <Input
              id={inputId}
              type="number"
              inputMode="numeric"
              min={1}
              value={row}
              onChange={(e) => setRow(e.target.value)}
              placeholder="Go to row"
              className="h-7 w-28 tabular-nums"
            />
            <Button type="submit" size="sm" variant="outline" disabled={loading || !row.trim()}>
              Go
            </Button>
          </form>
        </div>
      ) : null}
    </nav>
  );
}
