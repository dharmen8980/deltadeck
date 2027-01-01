import { test } from "node:test";
import assert from "node:assert/strict";
import { nextChunkLines, planHighlight } from "../../src/lib/highlight/highlight-plan.ts";

test("planHighlight: near the top, the first chunk takes in the screen", () => {
  assert.deepEqual(planHighlight(1000, null), { firstChunk: 100, provisional: null });
  assert.deepEqual(planHighlight(40, null), { firstChunk: 40, provisional: null });
  assert.deepEqual(planHighlight(1000, { start: 0, end: 45 }), { firstChunk: 100, provisional: null });
  assert.deepEqual(planHighlight(1000, { start: 90, end: 140 }), { firstChunk: 141, provisional: null });
  assert.deepEqual(planHighlight(30, { start: 0, end: 29 }), { firstChunk: 30, provisional: null });
});

test("planHighlight: far down, a provisional window with context above it", () => {
  assert.deepEqual(planHighlight(3000, { start: 1200, end: 1250 }), {
    firstChunk: 100,
    provisional: { from: 1150, start: 1200, end: 1299 },
  });
  // the window stops at the last line
  assert.deepEqual(planHighlight(1230, { start: 1200, end: 1229 }), {
    firstChunk: 100,
    provisional: { from: 1150, start: 1200, end: 1229 },
  });
});

test("nextChunkLines scales to the budget, at most halving or doubling", () => {
  assert.equal(nextChunkLines(100, 8), 100);
  assert.equal(nextChunkLines(100, 4), 200);
  assert.equal(nextChunkLines(100, 1), 200); // capped at double
  assert.equal(nextChunkLines(100, 400), 50); // a slow first chunk (regex compiles) only halves
  assert.equal(nextChunkLines(100, 0), 200);
  assert.equal(nextChunkLines(12, 100), 10); // the minimum
  assert.equal(nextChunkLines(1500, 1), 2000); // the maximum
});
