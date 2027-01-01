import { test } from "node:test";
import assert from "node:assert/strict";
import { must, numberedLines as lines } from "../helpers/diff.ts";
import { collapseContext, diffLineRows, lineChangeCounts, onlyWhitespaceChanged } from "../../src/lib/diff/line-diff.ts";

test("identical texts and newline normalisation give no changes", () => {
  const d = must(diffLineRows("a\nb\n", "a\nb\n"));
  assert.equal(d.added, 0);
  assert.equal(d.removed, 0);
  assert.equal(d.hunks.length, 0);
  const n = must(diffLineRows("a\r\nb", "a\nb\n", { normalize: true }));
  assert.equal(n.added + n.removed, 0);
  assert.equal(n.hunks.length, 0);
  const cr = must(diffLineRows("a\rb\n", "a\nb\n", { normalize: true }));
  assert.equal(cr.hunks.length, 0);
});

test("exact mode (default): only CRLF is folded, a final newline counts", () => {
  assert.equal(must(diffLineRows("a\r\nb\r\n", "a\nb\n")).hunks.length, 0);
  const nl = must(diffLineRows("a\nb", "a\nb\n"));
  assert.equal(nl.hunks.length, 1);
  assert.equal(nl.added, 1);
  assert.equal(nl.removed, 1);
  assert.equal(must(diffLineRows("a\rb\n", "a\nb\n")).hunks.length, 1);
});

test("a changed middle line", () => {
  const d = must(diffLineRows("a\nb\nc", "a\nB\nc"));
  const changed = d.rows.filter((r) => r.type !== "ctx");
  assert.deepEqual(changed, [
    { type: "del", text: "b", oldNo: 2 },
    { type: "add", text: "B", newNo: 2 },
  ]);
  assert.deepEqual(d.hunks, [{ oldStart: 2, oldLines: 1, newStart: 2, newLines: 1 }]);
  assert.equal(d.added, 1);
  assert.equal(d.removed, 1);
});

test("pure insertions at the end and at the start", () => {
  const end = must(diffLineRows("a\nb\n", "a\nb\nc\n"));
  assert.deepEqual(end.rows.at(-1), { type: "add", text: "c", newNo: 3 });
  assert.deepEqual(end.hunks, [{ oldStart: 3, oldLines: 0, newStart: 3, newLines: 1 }]);
  const start = must(diffLineRows("a\nb\n", "z\na\nb\n"));
  assert.deepEqual(start.rows[0], { type: "add", text: "z", newNo: 1 });
  assert.deepEqual(start.rows[1], { type: "ctx", text: "a", oldNo: 1, newNo: 2 });
  assert.deepEqual(start.hunks, [{ oldStart: 1, oldLines: 0, newStart: 1, newLines: 1 }]);
});

test("collapseContext keeps context around changes", () => {
  const a = lines(20);
  const b = lines(20, (i) => (i === 10 ? "changed" : `line ${i}`));
  const d = must(diffLineRows(a, b));
  const c = collapseContext(d.rows, 3);
  assert.deepEqual(
    c.map((r) => (r.type === "skip" ? `skip(${r.count})` : r.type)),
    ["skip(6)", "ctx", "ctx", "ctx", "del", "add", "ctx", "ctx", "ctx", "skip(7)"],
  );
  // skip rows point at their first line in the full rows (expanding a gap)
  assert.deepEqual(
    c.filter((r) => r.type === "skip").map((r) => [r.start, r.count]),
    [
      [0, 6],
      [14, 7],
    ],
  );
  const z = collapseContext(d.rows, 0);
  assert.deepEqual(
    z.map((r) => (r.type === "skip" ? `skip(${r.count})` : r.type)),
    ["skip(9)", "del", "add", "skip(10)"],
  );
});

test("maxEditLength gives up", () => {
  const a = lines(30);
  const b = lines(30, (i) => (i === 3 || i === 15 || i === 27 ? `x${i}` : `line ${i}`));
  assert.equal(diffLineRows(a, b, { maxEditLength: 1 }), null);
});

test("onlyWhitespaceChanged", () => {
  assert.equal(onlyWhitespaceChanged(must(diffLineRows("a\nb  \n", "a\nb\n"))), true);
  assert.equal(onlyWhitespaceChanged(must(diffLineRows("a\nb\n", "a\n\nb\n"))), true);
  assert.equal(onlyWhitespaceChanged(must(diffLineRows("a\nb\n", "a\nc\n"))), false);
  // a moved line is a real change
  assert.equal(onlyWhitespaceChanged(must(diffLineRows("x\na\nb\nc\n", "a\nb\nc\nx\n"))), false);
});

test("lineChangeCounts pairs removed with added lines in each run", () => {
  const d = must(diffLineRows("x\na\nb\nc\nd\n", "a\nB\nC\nD\nE\nF\n", { normalize: true }));
  // run 1: x removed; run 2: b c d -> B C D E F (3 modified, 2 added)
  assert.deepEqual(lineChangeCounts(d), { added: 2, modified: 3, removed: 1 });
  assert.deepEqual(lineChangeCounts(must(diffLineRows("a\n", "a\n"))), { added: 0, modified: 0, removed: 0 });
  assert.deepEqual(lineChangeCounts(must(diffLineRows("a\nb\n", "", { normalize: true }))), { added: 0, modified: 0, removed: 2 });
});
