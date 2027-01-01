import { test } from "node:test";
import assert from "node:assert/strict";
import { lineColumns, linesWithin, lowerBound, maxColumns, planWindow, sliceLines } from "../../src/lib/highlight/code-window.ts";

test("lowerBound finds the first index where the predicate turns false", () => {
  assert.equal(lowerBound(10, (i) => i < 4), 4);
  assert.equal(lowerBound(10, () => true), 10);
  assert.equal(lowerBound(10, () => false), 0);
  assert.equal(lowerBound(0, () => true), 0);
});

test("linesWithin: the lines reaching into the viewport, few reads", () => {
  // 1000 lines of 20 px, the first at y = -5000 (scrolled 250 lines down)
  let reads = 0;
  const rect = (i: number) => {
    reads++;
    return { top: -5000 + i * 20, bottom: -5000 + (i + 1) * 20 };
  };
  assert.deepEqual(linesWithin(1000, rect, 0, 900), { start: 250, end: 294 });
  assert.ok(reads < 30);
  // half a line in view at each end counts
  assert.deepEqual(linesWithin(1000, rect, 10, 905), { start: 250, end: 295 });
  // above the code, below it, and no lines
  assert.equal(linesWithin(1000, rect, -9000, -6000), null);
  assert.equal(linesWithin(1000, rect, 20000, 21000), null);
  assert.equal(linesWithin(0, rect, 0, 900), null);
  // the code starts lower on the page
  const low = (i: number) => ({ top: 600 + i * 20, bottom: 620 + i * 20 });
  assert.deepEqual(linesWithin(1000, low, 0, 900), { start: 0, end: 14 });
});

test("linesWithin: lines of different heights (an opened removal between two)", () => {
  const tops = [0, 20, 40, 300, 320];
  const rect = (i: number) => ({ top: tops[i], bottom: tops[i] + 20 });
  assert.deepEqual(linesWithin(5, rect, 60, 310), { start: 3, end: 3 });
  assert.equal(linesWithin(5, rect, 70, 290), null);
});

test("planWindow fills what comes into view and empties what is far from it", () => {
  const filled = new Set([10, 11, 12, 13, 14]);
  const p = planWindow(filled, { start: 12, end: 16 }, { start: 8, end: 20 });
  assert.deepEqual(p.fill, [15, 16]);
  assert.deepEqual(p.empty, []);
  const far = planWindow(filled, { start: 100, end: 102 }, { start: 97, end: 105 });
  assert.deepEqual(far.fill, [100, 101, 102]);
  assert.deepEqual(far.empty.sort((a, b) => a - b), [10, 11, 12, 13, 14]);
});

test("planWindow keeps pinned lines and fills them", () => {
  const p = planWindow(new Set([3, 50]), { start: 0, end: 5 }, { start: 0, end: 10 }, new Set([50, 70]));
  assert.deepEqual(p.fill, [0, 1, 2, 4, 5, 70]);
  assert.deepEqual(p.empty, []);
  // nothing on screen: everything not pinned goes
  assert.deepEqual(planWindow(new Set([1, 2]), null, null, new Set([2])), { fill: [], empty: [1] });
});

test("lineColumns expands tabs to the next tab stop", () => {
  assert.equal(lineColumns("abc"), 3);
  assert.equal(lineColumns("\tx"), 9);
  assert.equal(lineColumns("ab\tx"), 9);
  assert.equal(lineColumns("ab\tx", 4), 5);
  assert.equal(lineColumns(""), 0);
});

test("maxColumns is the widest line, tabs included", () => {
  assert.equal(maxColumns(["a", "abcdef", "ab"]), 6);
  assert.equal(maxColumns(["abcdef", "\t\tx"]), 17);
  assert.equal(maxColumns([]), 0);
});

test("sliceLines takes a selection's text from the source", () => {
  const lines = ["alpha", "beta", "gamma", "delta"];
  assert.equal(sliceLines(lines, 1, 1, 1, 3), "et");
  assert.equal(sliceLines(lines, 0, 2, 2, 3), "pha\nbeta\ngam");
  assert.equal(sliceLines(lines, 0, 0, 3, 5), "alpha\nbeta\ngamma\ndelta");
  assert.equal(sliceLines(lines, 2, 0, 1, 0), "");
});
