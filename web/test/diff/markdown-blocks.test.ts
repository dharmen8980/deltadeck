import { test } from "node:test";
import assert from "node:assert/strict";
import { must } from "../helpers/diff.ts";
import { blockMarks, diffMarkdownBlocks, sectionCount, splitMarkdownBlocks } from "../../src/lib/diff/markdown-blocks.ts";

const DOC = [
  "# Title", // 1
  "", // 2
  "Some paragraph.", // 3
  "", // 4
  "```js", // 5
  "const a = 1;", // 6
  "", // 7
  "const b = 2;", // 8
  "```", // 9
  "", // 10
  "| a | b |", // 11
  "| - | - |", // 12
  "| 1 | 2 |", // 13
  "", // 14
  "- one", // 15
  "- two", // 16
  "", // 17
  "<div>raw</div>", // 18
  "", // 19
  "[ref]: https://example.com", // 20
  "",
].join("\n");

test("splitMarkdownBlocks", () => {
  const blocks = splitMarkdownBlocks(DOC);
  assert.deepEqual(
    blocks.map((b) => [b.type, b.startLine, b.endLine]),
    [
      ["heading", 1, 1],
      ["paragraph", 3, 3],
      ["code", 5, 9],
      ["table", 11, 13],
      ["list", 15, 16],
      ["html", 18, 18],
    ],
  );
  assert.deepEqual(
    blocks.map((b) => b.index),
    [0, 1, 2, 3, 4, 5],
  );
});

const blocks = (a: string, b: string) => must(diffMarkdownBlocks(a, b));
const md = (...blocks: string[]) => blocks.join("\n\n") + "\n";

test("diffMarkdownBlocks: modified, added, removed", () => {
  const base = md("# T", "one", "two", "three");

  const mod = blocks(base, md("# T", "one", "TWO", "three"));
  assert.deepEqual(
    mod.changes.map((c) => c.kind),
    ["modified"],
  );
  assert.equal(mod.changes[0].newBlock?.startLine, 5);
  assert.equal(mod.changes[0].newBlock?.endLine, 5);
  assert.equal(sectionCount(mod), 1);

  const add = blocks(base, md("# T", "one", "new", "two", "three"));
  assert.deepEqual(
    add.changes.map((c) => c.kind),
    ["added"],
  );
  assert.equal(add.changes[0].newBlock?.text, "new");

  const del = blocks(base, md("# T", "one", "three"));
  assert.deepEqual(
    del.changes.map((c) => [c.kind, c.before]),
    [["removed", 2]],
  );
  assert.equal(del.newBlocks[2].text, "three");

  const last = blocks(base, md("# T", "one", "two"));
  assert.equal(last.changes.length, 1);
  assert.equal(last.changes[0].before, last.newBlocks.length);

  const ws = blocks(base, "# T  \n\none\t\n\ntwo\n\nthree   \n");
  assert.equal(ws.changes.length, 0);
  assert.equal(sectionCount(ws), 0);

  const fresh = blocks("", base);
  assert.deepEqual(
    fresh.changes.map((c) => c.kind),
    ["added", "added", "added", "added"],
  );
  assert.equal(sectionCount(fresh), 4);
  assert.deepEqual(fresh.counts, { added: 4, modified: 0, removed: 0 });
});

test("blockMarks", () => {
  const d = blocks(md("# T", "one", "two", "three", "four"), md("# T", "ONE", "two", "added", "three"));
  const m = blockMarks(d);
  assert.deepEqual(m.ranges, [
    { start: 3, end: 3, kind: "modified" },
    { start: 7, end: 7, kind: "added" },
  ]);
  assert.deepEqual(m.removed, [{ beforeLine: null, count: 1 }]);

  const mid = blockMarks(blocks(md("a", "b", "c"), md("a", "c")));
  assert.deepEqual(mid.removed, [{ beforeLine: 3, count: 1 }]);
});

test("diffMarkdownBlocks gives up (null) on budget or size", () => {
  const a = md(...Array.from({ length: 40 }, (_, i) => `para ${i}`));
  const b = md(...Array.from({ length: 40 }, (_, i) => `para ${i} changed`));
  assert.equal(diffMarkdownBlocks(a, b, { maxEditLength: 2 }), null);
  assert.equal(diffMarkdownBlocks(a, b, { maxChars: 10 }), null);
  assert.ok(diffMarkdownBlocks(a, b));
});
