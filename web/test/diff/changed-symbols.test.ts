import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizedDiff as diff, text } from "../helpers/diff.ts";
import { lineMarks } from "../../src/lib/diff/line-marks.ts";
import { changedSymbols, type SymbolRange } from "../../src/lib/diff/changed-symbols.ts";

const marksOf = (a: string, b: string, opts = {}) => lineMarks(diff(a, b), opts);

/** class A (1-12) { m1 (2-4), m2 (6-8), m3 (10-11) }, function f (14-16), function g (18, no end) */
const flat: SymbolRange[] = [
  { line: 1, endLine: 12, depth: 0 },
  { line: 2, endLine: 4, depth: 1 },
  { line: 6, endLine: 8, depth: 1 },
  { line: 10, endLine: 11, depth: 1 },
  { line: 14, endLine: 16, depth: 0 },
  { line: 18, depth: 0 },
];
const at = (kindsAt: number[], removed: (number | null)[] = [], lineCount = 20) => ({
  kinds: new Map(kindsAt.map((n) => [n, "modified" as const])),
  removed: removed.map((beforeLine) => ({ beforeLine, oldStart: 1, count: 1, lines: ["x"] })),
  lineCount,
});
const ids = (s: Set<number>) => [...s].sort((a, b) => a - b);

test("changedSymbols: a changed line marks the symbols around it", () => {
  assert.deepEqual(ids(changedSymbols(flat, at([7]))), [0, 2]);
  assert.deepEqual(ids(changedSymbols(flat, at([15]))), [4]);
  // between symbols: none (line 13 is outside A and before f)
  assert.deepEqual(ids(changedSymbols(flat, at([13]))), []);
  // no end line: up to the end of the file
  assert.deepEqual(ids(changedSymbols(flat, at([20]))), [5]);
  assert.deepEqual(ids(changedSymbols(flat, at([]))), []);
});

test("changedSymbols: removals inside, at the tail of a body, a whole symbol, at the end", () => {
  // inside m2 (before its line 7)
  assert.deepEqual(ids(changedSymbols(flat, at([], [7]))), [0, 2]);
  // the tail of m1 removed: the cut sits right after its last line (line 5 is blank)
  assert.deepEqual(ids(changedSymbols(flat, at([], [5]))), [0, 1]);
  // a whole method removed right before m3: its class, not m2 nor m3
  assert.deepEqual(ids(changedSymbols(flat, at([], [10]))), [0]);
  // a whole function removed before f: none of them
  assert.deepEqual(ids(changedSymbols(flat, at([], [14]))), []);
  // at the end: the symbol reaching the last line
  assert.deepEqual(ids(changedSymbols(flat, at([], [null]))), [5]);
  assert.deepEqual(ids(changedSymbols([{ line: 1, endLine: 20, depth: 0 }], at([], [null]))), [0]);
  assert.deepEqual(ids(changedSymbols([{ line: 1, endLine: 5, depth: 0 }], at([], [null]))), []);
});

test("changedSymbols: implicit ends stop at the next symbol of the same or a shallower depth", () => {
  const noEnds: SymbolRange[] = [
    { line: 1, depth: 0 },
    { line: 2, depth: 1 },
    { line: 5, depth: 1 },
    { line: 9, depth: 0 },
  ];
  assert.deepEqual(ids(changedSymbols(noEnds, at([3]))), [0, 1]);
  assert.deepEqual(ids(changedSymbols(noEnds, at([7]))), [0, 2]);
  assert.deepEqual(ids(changedSymbols(noEnds, at([12]))), [3]);
});

test("changedSymbols: from real marks", () => {
  const before = text(["def a():", "    return 1", "", "def b():", "    return 2", ""]);
  const after = text(["def a():", "    return 1", "", "def b():", "    return 3", ""]);
  const m = marksOf(before, after);
  const syms: SymbolRange[] = [
    { line: 1, endLine: 2, depth: 0 },
    { line: 4, endLine: 5, depth: 0 },
  ];
  assert.deepEqual(ids(changedSymbols(syms, m)), [1]);
});

test("changedSymbols: with the text, a removal right after a symbol counts when it is its body's tail", () => {
  // Python: the last line of a removed, b follows directly.
  const before = text(["def a():", "    x = 1", "    return x", "def b():", "    return 2"]);
  const after = text(["def a():", "    x = 1", "def b():", "    return 2"]);
  const m = marksOf(before, after);
  assert.deepEqual(m.removed.map((r) => r.beforeLine), [3]);
  const syms: SymbolRange[] = [
    { line: 1, depth: 0 },
    { line: 3, depth: 0 },
  ];
  const lines = after.split("\n");
  const lineText = (n: number) => lines[n - 1];
  assert.deepEqual(ids(changedSymbols(syms, m, lineText)), [0]);
  // Without the text: the old rule (a symbol starts where the removal sits: none).
  assert.deepEqual(ids(changedSymbols(syms, m)), []);
});

test("changedSymbols: with the text, the last function removed does not mark the one before it", () => {
  const before = text(["function a() {", "  return 1;", "}", "", "function c() {", "  return 3;", "}"]);
  const after = text(["function a() {", "  return 1;", "}"]);
  const m = marksOf(before, after);
  assert.deepEqual(m.removed.map((r) => r.beforeLine), [null]);
  const syms: SymbolRange[] = [{ line: 1, depth: 0 }];
  const lines = after.split("\n");
  assert.deepEqual(ids(changedSymbols(syms, m, (n) => lines[n - 1])), []);
  // The tail of the last function's body, removed at the end of the file: its dot.
  const tailBefore = text(["def a():", "    return 1", "def b():", "    x = 2", "    return x"]);
  const tailAfter = text(["def a():", "    return 1", "def b():", "    x = 2"]);
  const t = marksOf(tailBefore, tailAfter);
  const tl = tailAfter.split("\n");
  const py: SymbolRange[] = [
    { line: 1, depth: 0 },
    { line: 3, depth: 0 },
  ];
  assert.deepEqual(ids(changedSymbols(py, t, (n) => tl[n - 1])), [1]);
  // Removed blank lines after a symbol: no dot.
  const blank = { kinds: new Map(), removed: [{ beforeLine: 3, oldStart: 3, count: 1, lines: [""] }], lineCount: 4 };
  assert.deepEqual(ids(changedSymbols(py, blank, (n) => tl[n - 1])), []);
});
