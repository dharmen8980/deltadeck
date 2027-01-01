import { test } from "node:test";
import assert from "node:assert/strict";
import { runFind, TOO_SLOW } from "../../src/lib/find/run.ts";
import { opts } from "../helpers/find.ts";

test("runFind (no worker here): plain and regex, errors, caps", async () => {
  const r = await runFind("k1", "one two one", "one", opts());
  assert.deepEqual(r.starts, [0, 8]);
  const bad = await runFind("k1", "one", "(", opts({ regex: true }));
  assert.equal(bad.starts.length, 0);
  assert.ok(bad.error);
  const rx = await runFind("k1", "a1 b22 c333", "\\d{2,}", opts({ regex: true }));
  assert.deepEqual(rx.starts, [4, 8]);
  const capped = await runFind("k2", "y".repeat(100), "y", opts(), 10);
  assert.equal(capped.capped, true);
  assert.equal(capped.starts.length, 10);
  assert.equal(typeof TOO_SLOW, "string");
});
