import { test } from "node:test";
import assert from "node:assert/strict";

import { inView, targetOf } from "../../src/lib/review/targets.ts";

const el = (dataset: Record<string, string>, id = "") => ({ dataset, id });

test("target of a marked element: removal marker, block lines, code line", () => {
  assert.deepEqual(targetOf(el({ removedBefore: "12" })), { removedBefore: 12 });
  assert.deepEqual(targetOf(el({ removedBefore: "end" })), { removedBefore: null });
  assert.deepEqual(targetOf(el({ changeLines: "3-7" })), { lines: [3, 7] });
  assert.deepEqual(targetOf(el({ line: "40" })), { line: 40 });
  assert.deepEqual(targetOf(el({}, "L9")), { line: 9 });
  assert.equal(targetOf(el({}, "intro")), null);
});

test("in view: below the covered top of the view, above its bottom", () => {
  assert.equal(inView(57, 800), true);
  assert.equal(inView(56, 800), false);
  assert.equal(inView(799, 800), true);
  assert.equal(inView(800, 800), false);
});
