// Page math for the CSV / xlsx preview pager (no "@/" imports: tested with plain node).

import type { TablePageResponse } from "../api/types/viewers.ts";

/** One page as the server returned it (/api/csv, /api/xlsx). */
export interface TablePage {
  /** data row (0-based, header excluded) of the first row shown */
  offset: number;
  /** rows shown */
  count: number;
  total: number;
  /** the total is an estimate (a huge file is not read to its end) */
  estimated: boolean;
  hasMore: boolean;
  /** rows a page holds */
  pageSize: number;
}

export interface PagerState {
  /** 1-based rows shown, from–to (0–0 when none) */
  from: number;
  to: number;
  /** offsets the buttons load; null when disabled */
  first: number | null;
  prev: number | null;
  next: number | null;
  last: number | null;
  /** more than one page */
  paged: boolean;
}

/** Largest offset the server accepts (PAGE_OFFSET_MAX in readers/table.py). */
export const PAGE_OFFSET_MAX = 1e12;

const size = (p: TablePage) => Math.max(1, Math.floor(p.pageSize) || 1);

/** Offset of the last page (aligned to the page size), or null while the total is estimated. */
export function lastOffset(p: TablePage): number | null {
  if (p.estimated) return null;
  return Math.max(0, Math.floor((p.total - 1) / size(p)) * size(p));
}

export function pagerState(p: TablePage): PagerState {
  const last = lastOffset(p);
  return {
    from: p.count ? p.offset + 1 : 0,
    to: p.offset + p.count,
    first: p.offset > 0 ? 0 : null,
    prev: p.offset > 0 ? Math.max(0, p.offset - size(p)) : null,
    next: p.hasMore ? p.offset + p.count : null,
    last: p.hasMore && last !== null && last > p.offset ? last : null,
    paged: p.offset > 0 || p.hasMore,
  };
}

/** Clamp a 1-based "Go to row" to the rows there are (to what the server accepts when estimated). */
export function clampRow(row: number, p: TablePage): number {
  const max = p.estimated ? PAGE_OFFSET_MAX + 1 : Math.max(1, p.total);
  return Math.min(max, Math.max(1, Math.floor(row) || 1));
}

/** Offset of the page holding 1-based data row `row` (clamped to the rows there are). */
export function offsetForRow(row: number, p: TablePage): number {
  const r = clampRow(row, p);
  return Math.min(PAGE_OFFSET_MAX, Math.floor((r - 1) / size(p)) * size(p));
}

/** A page that came back empty past the end (the file shrank): the offset to load instead, else null. */
export function clampedOffset(p: TablePage): number | null {
  if (p.count || p.offset === 0) return null;
  return p.total > 0 && !p.estimated ? (lastOffset(p) ?? 0) : 0;
}

const n = (x: number) => x.toLocaleString("en-US");

/** "Rows 5,001–10,000 of 48,213" ("of about …" when estimated). */
export function pagerLabel(p: TablePage): string {
  const { from, to } = pagerState(p);
  const of = `${p.estimated ? "about " : ""}${n(p.total)}`;
  if (!p.count) return p.total ? `No rows here, ${of} in all` : "No rows";
  return `Rows ${n(from)}–${n(to)} of ${of}`;
}

/** The pager state of a page as /api/csv or /api/xlsx returned it. */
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
