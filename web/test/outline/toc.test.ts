import { test } from "node:test";
import assert from "node:assert/strict";

import { activeShownId, hasChildren, minLevelOf, parentsOf, shownRows, type TocHeading } from "../../src/lib/outline/toc.ts";

const h = (id: string, level: number, text = id): TocHeading => ({ id, level, text });
// a (2) > b (3) > c (4); d (3); e (2)
const rows = [h("a", 2, "Intro"), h("b", 3, "Setup"), h("c", 4, "Install deps"), h("d", 3, "Usage"), h("e", 2, "Notes")];
const parents = parentsOf(rows);

test("parents: the nearest earlier row with a lower level", () => {
  assert.deepEqual(parents, [-1, 0, 1, 0, -1]);
  assert.equal(minLevelOf(rows), 2);
  assert.equal(minLevelOf([]), Infinity);
  assert.deepEqual([0, 1, 2, 3, 4].map((i) => hasChildren(rows, i)), [true, true, false, false, false]);
});

test("shown rows: a query keeps matches and their parents, case-insensitively", () => {
  assert.deepEqual(shownRows(rows, parents, "DEPS", new Set()), [true, true, true, false, false]);
  assert.deepEqual(shownRows(rows, parents, "zzz", new Set()), [false, false, false, false, false]);
});

test("shown rows: a collapsed row hides everything under it", () => {
  assert.deepEqual(shownRows(rows, parents, "", new Set(["a"])), [true, false, false, false, true]);
  assert.deepEqual(shownRows(rows, parents, "", new Set(["b"])), [true, true, false, true, true]);
  assert.deepEqual(shownRows(rows, parents, "", new Set()), [true, true, true, true, true]);
});

test("active row: a folded-away one lights its nearest shown parent", () => {
  const shown = shownRows(rows, parents, "", new Set(["a"]));
  assert.equal(activeShownId(rows, parents, shown, "c"), "a");
  assert.equal(activeShownId(rows, parents, shown, "e"), "e");
  assert.equal(activeShownId(rows, parents, shown, "missing"), null);
});
