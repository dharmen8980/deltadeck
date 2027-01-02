import { test } from "node:test";
import assert from "node:assert/strict";

import { canBlame, replacedCachedVersion } from "../../src/lib/shell/file-version.ts";
import { CONTENT_MAX } from "../../src/lib/changes/change-rules.ts";

const v = (path: string, mtime: number, size: number, reloadKey = 0) => ({ info: { path, mtime, size }, reloadKey });

test("replacedCachedVersion: same file and reload, newer mtime or size", () => {
  assert.equal(replacedCachedVersion(null, v("a", 1, 1)), false);
  assert.equal(replacedCachedVersion(v("a", 1, 1), v("a", 2, 1)), true);
  assert.equal(replacedCachedVersion(v("a", 1, 1), v("a", 1, 2)), true);
  assert.equal(replacedCachedVersion(v("a", 1, 1), v("a", 1, 1)), false);
  assert.equal(replacedCachedVersion(v("a", 1, 1), v("b", 2, 1)), false);
  assert.equal(replacedCachedVersion(v("a", 1, 1, 0), v("a", 2, 1, 1)), false);
});

test("canBlame: tracked text files up to CONTENT_MAX", () => {
  assert.equal(canBlame({ kind: "code", size: 10 }, null), true);
  assert.equal(canBlame({ kind: "code", size: 10 }, "M"), true);
  assert.equal(canBlame({ kind: "code", size: 10 }, "??"), false);
  assert.equal(canBlame({ kind: "code", size: CONTENT_MAX + 1 }, null), false);
  assert.equal(canBlame({ kind: "image", size: 10 }, null), false);
  assert.equal(canBlame(null, null), false);
});
