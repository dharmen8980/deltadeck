import { test } from "node:test";
import assert from "node:assert/strict";
import { Budget, LineIndex, OutlineTimeout, cleanName } from "../../src/lib/outline/common.ts";

test("Budget: throws OutlineTimeout once past the deadline", () => {
  const b = new Budget(Date.now() - 1);
  assert.throws(() => b.check(), OutlineTimeout);
  // tick() only looks at the clock every 1024 calls
  const t = new Budget(Date.now() - 1);
  for (let i = 0; i < 1023; i++) t.tick();
  assert.throws(() => t.tick(), OutlineTimeout);
  assert.doesNotThrow(() => new Budget().check());
});

test("LineIndex and cleanName", () => {
  const idx = new LineIndex("a\nbc\n\nd");
  assert.deepEqual([0, 1, 2, 4, 5, 6, 99].map((o) => idx.line(o)), [1, 1, 2, 2, 3, 4, 4]);
  assert.equal(cleanName("  a\n   b\tc "), "a b c");
  assert.equal(cleanName("x".repeat(200)).length, 120);
});
