import { test } from "node:test";
import assert from "node:assert/strict";

import { clampedOffset, clampRow, offsetForRow, PAGE_OFFSET_MAX, pagerLabel, pagerState, type TablePage } from "../../src/lib/layout/table-pager.ts";

const page = (o: Partial<TablePage>): TablePage => ({
  offset: 0,
  count: 5000,
  total: 48213,
  estimated: false,
  hasMore: true,
  pageSize: 5000,
  ...o,
});

test("pager: first, middle and last pages", () => {
  assert.deepEqual(pagerState(page({})), { from: 1, to: 5000, first: null, prev: null, next: 5000, last: 45000, paged: true });
  const mid = pagerState(page({ offset: 5000 }));
  assert.deepEqual([mid.from, mid.to, mid.first, mid.prev, mid.next, mid.last], [5001, 10000, 0, 0, 10000, 45000]);
  const end = pagerState(page({ offset: 45000, count: 3213, hasMore: false }));
  assert.deepEqual([end.from, end.to, end.prev, end.next, end.last], [45001, 48213, 40000, null, null]);
  assert.equal(pagerLabel(page({ offset: 5000 })), "Rows 5,001–10,000 of 48,213");
});

test("pager: one page, estimated totals, odd page sizes", () => {
  assert.equal(pagerState(page({ count: 20, total: 20, hasMore: false })).paged, false);
  const est = page({ estimated: true, total: 1_000_000 });
  assert.equal(pagerState(est).last, null);
  assert.equal(pagerLabel(est), "Rows 1–5,000 of about 1,000,000");
  // a go-to-row fallback page not on a page boundary
  const odd = pagerState(page({ offset: 7, count: 300, pageSize: 300 }));
  assert.deepEqual([odd.prev, odd.next, odd.last], [0, 307, 48000]);
  assert.equal(pagerState(page({ pageSize: 0 })).next, 5000);
});

test("pager: go to row and shrunken files", () => {
  const p = page({});
  assert.equal(offsetForRow(1, p), 0);
  assert.equal(offsetForRow(5000, p), 0);
  assert.equal(offsetForRow(5001, p), 5000);
  assert.equal(offsetForRow(10 ** 9, p), 45000);
  assert.equal(offsetForRow(-3, p), 0);
  assert.equal(offsetForRow(NaN, p), 0);
  assert.equal(offsetForRow(10 ** 7, page({ estimated: true })), 10 ** 7 - 5000);
  // an estimated total never asks past the offset the server accepts
  assert.equal(clampRow(10 ** 13, page({ estimated: true })), PAGE_OFFSET_MAX + 1);
  assert.ok(offsetForRow(10 ** 13, page({ estimated: true })) <= PAGE_OFFSET_MAX);
  assert.equal(offsetForRow(10 ** 13, page({ estimated: true, pageSize: 7 })) % 7, 0);
  assert.equal(clampRow(10 ** 9, p), 48213);
  assert.equal(clampedOffset(page({ offset: 50000, count: 0, total: 12000, hasMore: false })), 10000);
  assert.equal(clampedOffset(page({ offset: 50000, count: 0, total: 0, hasMore: false })), 0);
  assert.equal(clampedOffset(page({ offset: 5000 })), null);
  assert.equal(pagerLabel(page({ count: 0, total: 0, hasMore: false })), "No rows");
});
