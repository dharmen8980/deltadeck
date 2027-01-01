import { test } from "node:test";
import assert from "node:assert/strict";

import { computeGaps, MAX_CHUNK, mergeSegments } from "../../src/lib/markdown/text-segments.ts";

const seg = (start: number, text: string, start_line: number) => ({ start, end: start + new TextEncoder().encode(text).length, start_line, text });

test("text segments: lines split without the final newline", () => {
  const [s] = mergeSegments([], [seg(0, "a\nb\n", 1)]);
  assert.deepEqual(s.lines, ["a", "b"]);
  assert.deepEqual(mergeSegments([], [seg(0, "", 1)])[0].lines, []);
});

test("text segments: overlapping parts merge by byte offset, contained ones drop", () => {
  const head = mergeSegments([], [seg(0, "one\ntwo\n", 1)]);
  const merged = mergeSegments(head, [seg(4, "two\nthree\n", 2), seg(0, "one\n", 1)]);
  assert.equal(merged.length, 1);
  assert.deepEqual(merged[0].lines, ["one", "two", "three"]);
  assert.equal(merged[0].end, 14);
});

test("text segments: multi-byte text merges on byte boundaries", () => {
  const head = mergeSegments([], [seg(0, "é\n", 1)]);
  const merged = mergeSegments(head, [seg(0, "é\nü\n", 1)]);
  assert.deepEqual(merged[0].lines, ["é", "ü"]);
});

test("text segments: gaps before, between and after the loaded parts", () => {
  const segs = mergeSegments([], [seg(10, "x\n", 3), seg(40, "y\n", 9)]);
  assert.deepEqual(computeGaps(segs, 100), [
    { start: 0, end: 10 },
    { start: 12, end: 40 },
    { start: 42, end: 100 },
  ]);
  assert.deepEqual(computeGaps(mergeSegments([], [seg(0, "z\n", 1)]), 2), []);
  assert.equal(MAX_CHUNK, 1024 * 1024);
});
