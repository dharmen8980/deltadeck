import assert from "node:assert/strict";
import test from "node:test";
import { qs, qsAlways, qsRepeat } from "../../src/lib/api/query.ts";

test("qs: drops nullish values, '' when none are left", () => {
  assert.equal(qs({ path: "a b/ü", n: 0, x: undefined, y: null }), "?path=a+b%2F%C3%BC&n=0");
  assert.equal(qs({ x: undefined }), "");
});

test("qsAlways: keeps the '?' when empty (the edit client's URLs)", () => {
  assert.equal(qsAlways({ limit: 50 }), "?limit=50");
  assert.equal(qsAlways({ x: undefined }), "?");
});

test("qsRepeat: a repeated parameter, encodeURIComponent-encoded (not '+' for spaces)", () => {
  assert.equal(qsRepeat("path", ["a b", "c&d"]), "&path=a%20b&path=c%26d");
  assert.equal(qsRepeat("path", []), "");
});
