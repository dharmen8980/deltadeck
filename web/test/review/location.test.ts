import { test } from "node:test";
import assert from "node:assert/strict";
import { splitMarkdownBlocks } from "../../src/lib/diff/markdown-blocks.ts";
import { enclosingSymbols, headingPath, lineLocation, markdownLocation } from "../../src/lib/review/location.ts";

test("headingPath: levels, setext headings, closing hashes, before the first heading", () => {
  const blocks = splitMarkdownBlocks("Intro\n\nTop\n===\n\n### Deep ##\n\n## Mid\n\ntext\n\n# Next\n\nend\n");
  assert.deepEqual(headingPath(blocks, 1), []);
  assert.deepEqual(headingPath(blocks, 6), ["Top", "Deep"]);
  assert.deepEqual(headingPath(blocks, 10), ["Top", "Mid"]);
  assert.deepEqual(headingPath(blocks, null), ["Next"]);
  assert.equal(markdownLocation(blocks, { kind: "added", start: 1, end: 1, beforeText: "", afterText: "Intro" }), "start of the document");
});

test("enclosingSymbols and lineLocation", () => {
  const flat = [
    { name: "Parser", line: 1, endLine: 20, depth: 0 },
    { name: "parse", line: 2, endLine: 10, depth: 1 },
    { name: "close", line: 11, depth: 1 },
    { name: "main", line: 22, depth: 0 },
  ];
  assert.deepEqual(enclosingSymbols(flat, [3, 5]), ["Parser", "parse"]);
  assert.deepEqual(enclosingSymbols(flat, [9, 12]), ["Parser"]);
  assert.deepEqual(enclosingSymbols(flat, [21]), []);
  assert.deepEqual(enclosingSymbols(flat, [30]), ["main"]);
  const h = { kind: "modified" as const, start: 3, end: 5, beforeText: "", afterText: "" };
  assert.equal(lineLocation(h, flat), "Line 3-5 · Parser > parse");
  assert.equal(lineLocation({ ...h, end: 3 }), "Line 3");
  assert.equal(lineLocation({ ...h, start: null, end: null, removedBefore: 12 }, flat), "removed before line 12 · Parser > close");
  assert.equal(lineLocation({ ...h, start: null, end: null, removedBefore: null }, flat), "removed at the end");
  // A removed body tail: in the symbol whose first line is indented less than the removed text.
  const src = ["class A:", "    def f(self):", "        x = 1", "", "def g():", "    pass"];
  const syms = [
    { name: "A", line: 1, endLine: 3, depth: 0 },
    { name: "f", line: 2, endLine: 3, depth: 1 },
    { name: "g", line: 5, endLine: 6, depth: 0 },
  ];
  const tail = { ...h, start: null, end: null, removedBefore: 4, beforeText: "        return x" };
  const text = (n: number) => src[n - 1];
  assert.equal(lineLocation(tail, syms), "removed before line 4");
  assert.equal(lineLocation(tail, syms, text), "removed before line 4 · A > f");
  assert.equal(lineLocation({ ...tail, beforeText: "    def h(self):\n        pass" }, syms, text), "removed before line 4 · A");
  assert.equal(lineLocation({ ...tail, removedBefore: 5, beforeText: "def h():" }, syms, text), "removed before line 5");
});
