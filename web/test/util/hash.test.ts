import assert from "node:assert/strict";
import test from "node:test";
import { fnv1a36 } from "../../src/lib/util/hash.ts";

/** The FNV-1a both callers (review basket ids, outline cache keys) had before it was shared. */
function reference(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(36);
}

test("fnv1a36: known values (ids built from it are saved, so they must never change)", () => {
  assert.equal(fnv1a36(""), (0x811c9dc5).toString(36));
  assert.equal(fnv1a36("a"), (0xe40c292c).toString(36));
  assert.equal(fnv1a36("foobar"), (0xbf9cf968).toString(36));
});

test("fnv1a36: parity with the previous inline implementation", () => {
  for (const s of ["", "x", "hello world", "é漢字😀", "line\u0000break\n", "a".repeat(10_000)]) {
    assert.equal(fnv1a36(s), reference(s));
  }
});
