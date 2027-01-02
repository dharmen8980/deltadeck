import { test } from "node:test";
import assert from "node:assert/strict";

import { diffLineRows } from "../../src/lib/diff/line-diff.ts";
import { basketKind, itemsFor, reviewHunksOf } from "../../src/lib/review/file-items.ts";

test("basket kinds: markdown, docx, code and text", () => {
  assert.deepEqual(["markdown", "docx", "code", "text", "json", "csv"].map(basketKind), [true, true, true, true, false, false]);
});

test("review hunks: the line diff for code and text, nothing without a diff or for other kinds", () => {
  const lineDiff = diffLineRows("a\nb\nc\n", "a\nB\nc\nd\n");
  assert.ok(lineDiff);
  const hunks = reviewHunksOf("code", { lineDiff, markdownDiff: null });
  assert.ok(hunks.length > 0);
  assert.deepEqual(reviewHunksOf("text", { lineDiff, markdownDiff: null }), hunks);
  assert.deepEqual(reviewHunksOf("markdown", { lineDiff, markdownDiff: null }), []);
  assert.deepEqual(reviewHunksOf("json", { lineDiff, markdownDiff: null }), []);
  assert.deepEqual(reviewHunksOf("code", { lineDiff: null, markdownDiff: null }), []);
});

test("items: one per hunk, located by line, ids distinct", () => {
  const lineDiff = diffLineRows("a\nb\nc\nd\ne\n", "a\nX\nc\nd\nY\n");
  assert.ok(lineDiff);
  const hunks = reviewHunksOf("text", { lineDiff, markdownDiff: null });
  const items = itemsFor({ path: "notes.txt", kind: "text" }, hunks, null);
  assert.equal(items.length, hunks.length);
  assert.ok(items.every((i) => i.path === "notes.txt" && i.location.startsWith("Line ")));
  assert.equal(new Set(items.map((i) => i.id)).size, items.length);
});
