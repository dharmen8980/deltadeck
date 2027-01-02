import { test } from "node:test";
import assert from "node:assert/strict";

import { SEARCH_HLL_MAX, searchRoute } from "../../src/lib/shell/search-route.ts";

const match = { line: 12, text: "  hello world  " };

test("searchRoute: line views jump to the matched line", () => {
  for (const kind of ["text", "code", "json"] as const) assert.deepEqual(searchRoute({ path: "a", kind, match, query: "he" }), { hash: "L12" });
});

test("searchRoute: rendered views highlight the query near the trimmed line text", () => {
  for (const kind of ["markdown", "mermaid", "docx"] as const)
    assert.deepEqual(searchRoute({ path: "a", kind, match, query: "he" }), { hl: "he", hll: "hello world" });
  const long = { line: 1, text: "x".repeat(SEARCH_HLL_MAX + 50) };
  const r = searchRoute({ path: "a", kind: "markdown", match: long, query: "x" });
  assert.equal(r && "hll" in r ? r.hll.length : 0, SEARCH_HLL_MAX);
});

test("searchRoute: name matches and other kinds just open the file", () => {
  assert.equal(searchRoute({ path: "a", kind: "code", query: "a" }), undefined);
  assert.equal(searchRoute({ path: "a", kind: "image", match, query: "a" }), undefined);
});
