import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizedDiff as ldiff, text as lines } from "../helpers/diff.ts";
import { blockMarks, diffMarkdownBlocks } from "../../src/lib/diff/markdown-blocks.ts";
import { lineMarks } from "../../src/lib/diff/line-marks.ts";
import { findHunk, hunkFinder, lineHunks, markdownHunks } from "../../src/lib/review/hunks.ts";
import { markdownLocation } from "../../src/lib/review/location.ts";

test("lineHunks: one per run of changes, matching the line marks' anchors and removals", () => {
  const a = lines(["a", "b", "c", "d", "e", "f"]);
  const b = lines(["a", "B", "c", "d", "x", "y", "f"]);
  const d = ldiff(a, lines(["a", "B", "c", "e", "f", "g"]));
  const hs = lineHunks(d);
  assert.deepEqual(
    hs.map((h) => [h.kind, h.start, h.end, h.removedBefore, h.beforeText, h.afterText]),
    [
      ["modified", 2, 2, undefined, "b", "B"],
      ["removed", null, null, 4, "d", ""],
      ["added", 6, 6, undefined, "", "g"],
    ],
  );
  const m = lineMarks(d);
  // Every anchor the views mark resolves to a hunk, and every removal marker too.
  for (const n of m.anchors) assert.ok(findHunk(hs, { line: n }) >= 0, `anchor ${n}`);
  for (const r of m.removed) assert.ok(findHunk(hs, { removedBefore: r.beforeLine }) >= 0);
  const m2 = lineMarks(ldiff(a, b));
  const hs2 = lineHunks(ldiff(a, b));
  assert.equal(hs2.length, m2.anchors.length);
  assert.equal(hs2[1].kind, "modified");
  assert.deepEqual([hs2[1].start, hs2[1].end], [5, 6]);
});

test("lineHunks agrees with lineMarks: anchors, removal markers and line kinds", () => {
  const fixtures: [string, string][] = [
    [lines(["a", "b", "c", "d", "e", "f"]), lines(["a", "B", "c", "e", "f", "g"])],
    [lines(["a", "b", "c", "d"]), lines(["a", "B"])],
    [lines(["a", "b", "c"]), lines(["b", "c"])],
    [lines(["a", "b", "c"]), lines(["a", "b"])],
    ["a\nb\nc", "a\nB\nc\nd"],
    [lines(["a", "b", "c", "d", "e"]), lines(["a", "X", "Y", "Z", "e", "f"])],
    [lines(["x", "a", "b", "c", "y"]), lines(["x", "A", "y", "z"])],
  ];
  for (const [a, b] of fixtures) {
    const d = ldiff(a, b);
    const hs = lineHunks(d);
    const m = lineMarks(d);
    const where = JSON.stringify([a, b]);
    assert.deepEqual(
      hs.map((h) => h.start ?? h.removedBefore).filter((n) => n != null),
      m.anchors,
      `anchors ${where}`,
    );
    assert.deepEqual(
      hs.filter((h) => h.removedBefore !== undefined).map((h) => h.removedBefore),
      m.removed.map((r) => r.beforeLine),
      `removed ${where}`,
    );
    const kinds = new Map<number, string>();
    for (const h of hs) {
      if (h.start === null || h.end === null) continue;
      const pairs = h.kind === "modified" ? Math.min(h.beforeText.split("\n").length, h.end - h.start + 1) : 0;
      for (let n = h.start; n <= h.end; n++) kinds.set(n, n - h.start < pairs ? "modified" : "added");
    }
    assert.deepEqual([...kinds].sort((x, y) => x[0] - y[0]), [...m.kinds].sort((x, y) => x[0] - y[0]), `kinds ${where}`);
  }
});

test("hunkFinder gives findHunk's answers", () => {
  const md = diffMarkdownBlocks("# A\n\none\n\ntwo\n\nthree\n", "# A\n\nONE\n\nthree\n\nfour\n");
  const cases = [
    lineHunks(ldiff(lines(["a", "b", "c", "d", "e", "f"]), lines(["a", "B", "c", "e", "f", "g"]))),
    lineHunks(ldiff(lines(["a", "b", "c", "d"]), lines(["a", "B"]))),
    md ? markdownHunks(md) : [],
  ];
  for (const hs of cases) {
    const find = hunkFinder(hs);
    const targets = [
      ...Array.from({ length: 12 }, (_, i) => ({ line: i })),
      ...Array.from({ length: 12 }, (_, i) => ({ removedBefore: i as number | null })),
      { removedBefore: null },
      ...Array.from({ length: 10 }, (_, i) => ({ lines: [i, i + 2] as [number, number] })),
    ];
    for (const t of targets) assert.equal(find(t), findHunk(hs, t), JSON.stringify(t));
  }
});

test("lineHunks: extra removed lines after a modified run, and a removal at the end", () => {
  const d = ldiff(lines(["a", "b", "c", "d"]), lines(["a", "B"]));
  const [h] = lineHunks(d);
  assert.equal(h.kind, "modified");
  assert.equal(h.removedBefore, null);
  assert.equal(findHunk([h], { removedBefore: null }), 0);
  assert.equal(findHunk([h], { line: 2 }), 0);
  assert.equal(findHunk([h], { line: 1 }), -1);
});

test("markdownHunks: highlighted blocks and removal groups, as blockMarks marks them", () => {
  const a = "# Title\n\nIntro.\n\n## Setup\n\nOld step.\n\nGone one.\n\nGone two.\n\n## Use\n\nRun it.\n";
  const b = "# Title\n\nIntro.\n\n## Setup\n\nNew step.\n\n## Use\n\nRun it.\n\nMore.\n";
  const d = diffMarkdownBlocks(a, b);
  assert.ok(d);
  const hs = markdownHunks(d);
  assert.deepEqual(
    hs.map((h) => [h.kind, h.start, h.removedBefore, h.beforeText, h.afterText]),
    [
      ["modified", 7, undefined, "Old step.", "New step."],
      ["removed", null, 9, "Gone one.\n\nGone two.", ""],
      ["added", 13, undefined, "", "More."],
    ],
  );
  const marks = blockMarks(d);
  for (const r of marks.ranges) assert.ok(findHunk(hs, { lines: [r.start, r.end] }) >= 0);
  for (const r of marks.removed) assert.ok(findHunk(hs, { removedBefore: r.beforeLine }) >= 0);
  assert.equal(markdownLocation(d.newBlocks, hs[0]), "Title > Setup");
  assert.equal(markdownLocation(d.newBlocks, hs[1]), "Title > Setup");
  assert.equal(markdownLocation(d.newBlocks, hs[2]), "Title > Use");
});
