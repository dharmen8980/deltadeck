import { test } from "node:test";
import assert from "node:assert/strict";

import { rangeAround, sampleRows, scrollOffsetForIndex, spacerHeights, visibleRange } from "../../src/lib/layout/virtual-rows.ts";

test("visibleRange: the rows in view plus overscan, clamped to the list", () => {
  // top of the list in view, 900px tall, 36px rows: rows 0–24 visible
  assert.deepEqual(visibleRange(0, 900, 36, 5000, 20), { start: 0, end: 45 });
  // the list starts below the top of the viewport
  assert.deepEqual(visibleRange(-300, 900, 36, 5000, 20), { start: 0, end: 37 });
  // scrolled into the middle
  assert.deepEqual(visibleRange(36 * 1000, 900, 36, 5000, 20), { start: 980, end: 1045 });
  // near and past the end
  assert.deepEqual(visibleRange(36 * 4990, 900, 36, 5000, 20), { start: 4970, end: 5000 });
  assert.deepEqual(visibleRange(36 * 9000, 900, 36, 5000, 20), { start: 5000, end: 5000 });
  // the list far below the viewport: only the overscan
  assert.deepEqual(visibleRange(-5000, 900, 36, 5000, 20), { start: 0, end: 20 });
});

test("visibleRange: empty list or no height", () => {
  assert.deepEqual(visibleRange(0, 900, 36, 0, 20), { start: 0, end: 0 });
  assert.deepEqual(visibleRange(0, 900, 0, 10, 20), { start: 0, end: 0 });
  assert.deepEqual(visibleRange(0, 900, 36, 3, 20), { start: 0, end: 3 });
});

test("scrollOffsetForIndex: the row in the middle of the viewport", () => {
  assert.equal(scrollOffsetForIndex(0, 36, 900), 0);
  assert.equal(scrollOffsetForIndex(1000, 36, 900), 36 * 1000 + 18 - 450);
});

test("rangeAround: renders the row it centres", () => {
  for (const i of [0, 12, 2500, 4999]) {
    const r = rangeAround(i, 900, 36, 5000, 20);
    assert.ok(r.start <= i && i < r.end, `${i} in ${r.start}–${r.end}`);
  }
});

test("spacerHeights: stand in for the rows not rendered", () => {
  assert.deepEqual(spacerHeights({ start: 980, end: 1045 }, 36, 5000), { top: 980 * 36, bottom: 3955 * 36 });
  assert.deepEqual(spacerHeights({ start: 0, end: 30 }, 36, 30), { top: 0, bottom: 0 });
});

test("sampleRows: the head, then spread through the rest, in order and distinct", () => {
  assert.deepEqual(sampleRows(5, 100, 400), [0, 1, 2, 3, 4]);
  const s = sampleRows(5000, 100, 400);
  assert.equal(s[0], 0);
  assert.equal(s[99], 99);
  assert.ok(s.length <= 501);
  assert.ok(s[s.length - 1] >= 4980);
  for (let i = 1; i < s.length; i++) assert.ok(s[i] > s[i - 1]);
  assert.deepEqual(sampleRows(0), []);
});
