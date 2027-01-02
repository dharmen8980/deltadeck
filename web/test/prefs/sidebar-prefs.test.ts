import { test } from "node:test";
import assert from "node:assert/strict";

import { NO_KINDS, parseKinds } from "../../src/lib/prefs/sidebar-prefs.ts";

test("parseKinds keeps the strings of a JSON array", () => {
  assert.deepEqual(parseKinds('["code",1,"markdown"]'), ["code", "markdown"]);
  assert.equal(parseKinds(null).length, 0);
});

test("parseKinds: corrupt or non-array values are none", () => {
  assert.equal(parseKinds("{"), NO_KINDS);
  assert.equal(parseKinds('{"a":1}'), NO_KINDS);
});
