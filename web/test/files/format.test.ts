import { test } from "node:test";
import assert from "node:assert/strict";

import { formatBytes, plural, whenMs } from "../../src/lib/files/format.ts";

test("format: plural, formatBytes, whenMs", () => {
  assert.equal(plural(1, "line"), "1 line");
  assert.equal(plural(2, "line"), "2 lines");
  assert.equal(formatBytes(512), "512 B");
  assert.equal(formatBytes(1536), "1.5 KB");
  assert.equal(formatBytes(NaN), "?");
  assert.equal(whenMs(2), 2000);
  assert.equal(whenMs(2e12), 2e12);
  assert.equal(whenMs("1970-01-01T00:00:01Z"), 1000);
  assert.ok(Number.isNaN(whenMs(null)));
});
