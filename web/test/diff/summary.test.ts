import { test } from "node:test";
import assert from "node:assert/strict";
import { must } from "../helpers/diff.ts";
import { diffLineRows } from "../../src/lib/diff/line-diff.ts";
import { diffVersions, summarizeChange } from "../../src/lib/diff/summary.ts";

// ---------- summarizeChange (the banner's and the What's new feed's detail) ----------

const summarize = (oldText: string, newText: string, markdown = true, sizeDelta = 0) => {
  const { lineDiff, markdownDiff } = diffVersions(oldText, newText, markdown);
  return summarizeChange({ markdown, textKind: true, baseText: oldText, currentText: newText, lineDiff, markdownDiff, sizeDelta });
};

test("summarizeChange: markdown blocks added / edited / removed", () => {
  const s = summarize("# T\n\nkeep\n\nold para\n\ngone\n", "# T\n\nkeep\n\nnew para\n\nadded one\n");
  assert.equal(s.type, "blocks");
  if (s.type !== "blocks") return;
  assert.equal(s.added + s.modified + s.removed, s.total);
  assert.ok(s.modified >= 1);
});

test("summarizeChange: other text gives line counts", () => {
  const s = summarize("a\nb\nc\n", "a\nB\nc\nd\n", false);
  assert.deepEqual(s, { type: "lines", changes: 2, added: 2, removed: 1 });
});

test("summarizeChange: with line marks (code, text, json), added / edited / removed lines", () => {
  const oldText = "a\nb\nc\ngone 1\ngone 2\nz\n";
  const newText = "a\nB\nnew\nc\nz\n";
  const { lineDiff } = diffVersions(oldText, newText, false);
  const input = { markdown: false, textKind: true, baseText: oldText, currentText: newText, lineDiff, markdownDiff: null, sizeDelta: 0 };
  assert.deepEqual(summarizeChange({ ...input, lineMarks: true }), {
    type: "lines",
    changes: 2,
    added: 2,
    removed: 3,
    kinds: { added: 1, modified: 1, removed: 2 },
  });
  // Off (csv, and the default): no kinds, as before.
  assert.equal("kinds" in summarizeChange(input), false);
});

test("summarizeChange: whitespace only, same text, too many, size only", () => {
  assert.deepEqual(summarize("a b\n", "a  b\n", false), { type: "whitespace" });
  // Line-marked kinds (code, text) mark whitespace-only lines too: the counts come along.
  const ws = must(diffLineRows("def f():\n  return 1\n", "def f():\n    return 1\n", { normalize: true }));
  assert.deepEqual(
    summarizeChange({ markdown: false, textKind: true, baseText: "", currentText: "", lineDiff: ws, markdownDiff: null, sizeDelta: 2, lineMarks: true }),
    { type: "whitespace", kinds: { added: 0, modified: 1, removed: 0 } },
  );
  assert.deepEqual(summarize("a\r\nb", "a\nb\n", false), { type: "same" });
  // Both texts known, the diff gave up.
  assert.deepEqual(
    summarizeChange({ markdown: false, textKind: true, baseText: "a\n", currentText: "b\n", lineDiff: null, markdownDiff: null, sizeDelta: 0 }),
    { type: "too-many" },
  );
  assert.deepEqual(
    summarizeChange({ markdown: false, textKind: true, baseText: null, currentText: "b\n", lineDiff: null, markdownDiff: null, sizeDelta: 2048 }),
    { type: "size", delta: 2048, noCopy: true, tooLarge: false },
  );
  assert.deepEqual(
    summarizeChange({ markdown: false, textKind: false, baseText: null, currentText: null, lineDiff: null, markdownDiff: null, sizeDelta: -3 }),
    { type: "size", delta: -3, noCopy: false, tooLarge: false },
  );
});

test("summarizeChange: a saved copy but no current text is not 'no copy'", () => {
  const base = { markdown: false, textKind: true, lineDiff: null, markdownDiff: null, sizeDelta: 5 };
  // Over the fetch limit: too large to compare, whether or not a copy was saved.
  assert.deepEqual(summarizeChange({ ...base, baseText: "a\n", currentText: null, tooLarge: true }), {
    type: "size",
    delta: 5,
    noCopy: false,
    tooLarge: true,
  });
  assert.deepEqual(summarizeChange({ ...base, baseText: null, currentText: null, tooLarge: true }), {
    type: "size",
    delta: 5,
    noCopy: false,
    tooLarge: true,
  });
  // The current text could not be read (deleted meanwhile): just the size.
  assert.deepEqual(summarizeChange({ ...base, baseText: "a\n", currentText: null }), {
    type: "size",
    delta: 5,
    noCopy: false,
    tooLarge: false,
  });
});

test("diffVersions: a smaller budget is passed to both diffs", () => {
  const a = Array.from({ length: 4000 }, (_, i) => `line ${i} ${i % 7}`).join("\n");
  const b = Array.from({ length: 4000 }, (_, i) => `line ${(i * 7919) % 4000} x`).join("\n");
  const t = Date.now();
  const r = diffVersions(a, b, true, { timeoutMs: 1 });
  assert.ok(Date.now() - t < 500);
  assert.equal(r.lineDiff, null);
  assert.equal(r.markdownDiff, null);
});

test("summarizeChange: markdown where only definitions changed falls back to lines", () => {
  const s = summarize("Text [x].\n\n[x]: https://a.example\n", "Text [x].\n\n[x]: https://b.example\n");
  assert.equal(s.type, "lines");
});
