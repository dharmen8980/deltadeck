import { test } from "node:test";
import assert from "node:assert/strict";
import { cellMatches, cellsText, findInCells } from "../../src/lib/find/cells.ts";
import { findInText } from "../../src/lib/find/core.ts";
import { re } from "../helpers/find.ts";

test("cells: per cell, row-major, never across cells, empty cells skipped", () => {
  const rows = [
    ["name", "city"],
    ["Ada", "London"],
    ["", "don"],
    ["Don", "Paris\nLondon"],
  ];
  const r = findInCells(rows, re("don"));
  assert.deepEqual(r.matches, [
    { row: 1, col: 1, start: 3, end: 6 },
    { row: 2, col: 1, start: 0, end: 3 },
    { row: 3, col: 0, start: 0, end: 3 },
    { row: 3, col: 1, start: 9, end: 12 },
  ]);
  // "a" at a cell end and "L" at the next cell start do not join
  assert.equal(findInCells([["xa", "Ly"]], re("aL")).matches.length, 0);
  // a line break inside a cell is a space for matching
  assert.equal(findInCells([["Paris\nLondon"]], re("s L", {})).matches.length, 1);
  // anchors are per cell
  assert.equal(findInCells([["ab", "ab"]], re("^ab$", { regex: true })).matches.length, 2);
});

test("cells: width limit, caps, mapping from a worker-style result", () => {
  const rows = [["x", "x", "x"], ["x", "x", "x"]];
  assert.equal(findInCells(rows, re("x"), { cols: 2 }).matches.length, 4);
  const capped = findInCells(rows, re("x"), { max: 4 });
  assert.equal(capped.matches.length, 4);
  assert.equal(capped.capped, true);
  const ct = cellsText([["ab", "cab"], ["b"]]);
  assert.equal(ct.text, "ab\ncab\nb");
  assert.deepEqual(cellMatches(ct, findInText(ct.text, re("b"))), [
    { row: 0, col: 0, start: 1, end: 2 },
    { row: 0, col: 1, start: 2, end: 3 },
    { row: 1, col: 0, start: 0, end: 1 },
  ]);
});

test("cells: a large sheet with a match near the end", () => {
  const rows = Array.from({ length: 5000 }, (_, i) => [`row ${i}`, `value ${i * 7}`, "filler text"]);
  rows[4990][2] = "the needle";
  const r = findInCells(rows, re("needle"));
  assert.deepEqual(r.matches, [{ row: 4990, col: 2, start: 4, end: 10 }]);
});

test("cells: header and rows in display order, matches name their cell", () => {
  const ct = cellsText([["Name", "City"], ["ann", "Oslo"], ["", "oslo two"]], 2);
  const r = findInText(ct.text, re("oslo"));
  assert.deepEqual(
    cellMatches(ct, r).map((m) => [m.row, m.col, m.start]),
    [
      [1, 1, 0],
      [2, 1, 0],
    ],
  );
});

test("cells: a CR in a cell is a space", () => {
  const ct = cellsText([["a\r\nb"]], 1);
  assert.equal(ct.text, "a  b");
});
