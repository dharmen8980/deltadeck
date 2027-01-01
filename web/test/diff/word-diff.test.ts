import { test } from "node:test";
import assert from "node:assert/strict";
import { must } from "../helpers/diff.ts";
import { diffLineRows } from "../../src/lib/diff/line-diff.ts";
import { diffWordsInLine, intraLineHighlights } from "../../src/lib/diff/word-diff.ts";

test("word diff inside an edited line", () => {
  const w = diffWordsInLine("This page covers the setup.", "This page explains the setup.");
  assert.ok(w);
  assert.deepEqual(
    w.old.filter((s) => s.changed).map((s) => s.text),
    ["covers"],
  );
  assert.deepEqual(
    w.new.filter((s) => s.changed).map((s) => s.text),
    ["explains"],
  );
  assert.equal(w.new.map((s) => s.text).join(""), "This page explains the setup.");
  // Mostly different lines: no word highlights.
  assert.equal(diffWordsInLine("alpha beta gamma", "one two three"), null);

  const d = must(diffLineRows("a\nThis page covers the setup.\nb\n", "a\nThis page explains the setup.\nb\n"));
  const hl = intraLineHighlights(d.rows);
  assert.deepEqual([...hl.keys()], [1, 2]);
});
