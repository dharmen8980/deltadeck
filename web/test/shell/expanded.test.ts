import { test } from "node:test";
import assert from "node:assert/strict";

import { missingAny, remappedExpanded, toggledExpanded, withExpanded } from "../../src/lib/shell/expanded.ts";

test("withExpanded adds paths into a new set", () => {
  const prev = new Set(["a"]);
  const next = withExpanded(prev, ["a", "b"]);
  assert.notEqual(next, prev);
  assert.deepEqual([...next], ["a", "b"]);
});

test("missingAny: true only when one path is not expanded", () => {
  assert.equal(missingAny(new Set(["a", "a/b"]), ["a", "a/b"]), false);
  assert.equal(missingAny(new Set(["a"]), ["a", "a/b"]), true);
  assert.equal(missingAny(new Set(), []), false);
});

test("toggledExpanded opens and closes", () => {
  assert.deepEqual([...toggledExpanded(new Set(["a"]), "b", true)], ["a", "b"]);
  assert.deepEqual([...toggledExpanded(new Set(["a", "b"]), "a", false)], ["b"]);
});

test("remappedExpanded moves paths under the old folder, keeps the set when none moved", () => {
  const prev = new Set(["x", "a", "a/b", "ab"]);
  assert.deepEqual([...remappedExpanded(prev, "a", "z")], ["x", "z", "z/b", "ab"]);
  const same = new Set(["x"]);
  assert.equal(remappedExpanded(same, "a", "z"), same);
});
