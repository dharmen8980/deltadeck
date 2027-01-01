import { test } from "node:test";
import assert from "node:assert/strict";
import { basketItem, clipLines, groupByFile, hunkOccurrences } from "../../src/lib/review/basket-item.ts";

test("clipLines: trims blank ends, caps the lines", () => {
  assert.deepEqual(clipLines("\n\n  a\nb\n\n"), { text: "  a\nb", more: 0 });
  const long = Array.from({ length: 70 }, (_, i) => `l${i}`).join("\n");
  const c = clipLines(long);
  assert.equal(c.text.split("\n").length, 60);
  assert.equal(c.more, 10);
});

test("basketItem ids: the same change of the same file once; groupByFile orders by position", () => {
  const h = { kind: "added" as const, start: 9, end: 9, beforeText: "", afterText: "x" };
  const a = basketItem("a.md", "markdown", h, "S");
  assert.equal(a.id, basketItem("a.md", "markdown", { ...h }, "S").id);
  assert.notEqual(a.id, basketItem("b.md", "markdown", h, "S").id);
  const b = basketItem("a.md", "markdown", { ...h, start: 2, end: 2, afterText: "y" }, "T");
  const c = basketItem("z.py", "code", h, "Line 9");
  // An edit above moves the change: same id. Identical changes in one file: told apart.
  assert.equal(a.id, basketItem("a.md", "markdown", { ...h, start: 30, end: 30 }, "S").id);
  const twins = [h, { ...h, start: 20, end: 20 }];
  const occ = hunkOccurrences(twins);
  assert.deepEqual(occ, [0, 1]);
  assert.notEqual(basketItem("a.md", "markdown", twins[0], "S", occ[0]).id, basketItem("a.md", "markdown", twins[1], "S", occ[1]).id);
  const g = groupByFile([a, c, b]);
  assert.deepEqual(g.map((x) => [x.path, x.items.map((i) => i.line)]), [["a.md", [2, 9]], ["z.py", [9]]]);
});
