import assert from "node:assert/strict";
import test from "node:test";
import { lowerBound, lowerBoundBy, upperBound } from "../../src/lib/util/binary-search.ts";

test("lowerBoundBy: the first index where the predicate turns false", () => {
  assert.equal(lowerBoundBy(10, (i) => i < 4), 4);
  assert.equal(lowerBoundBy(10, () => true), 10);
  assert.equal(lowerBoundBy(10, () => false), 0);
  assert.equal(lowerBoundBy(0, () => true), 0);
});

test("lowerBound: first index with a value >= the one asked", () => {
  assert.equal(lowerBound([1, 3, 3, 5], 0), 0);
  assert.equal(lowerBound([1, 3, 3, 5], 3), 1);
  assert.equal(lowerBound([1, 3, 3, 5], 4), 3);
  assert.equal(lowerBound([1, 3, 3, 5], 9), 4);
  assert.equal(lowerBound([], 9), 0);
});

test("upperBound: first index with a value > the one asked", () => {
  assert.equal(upperBound([1, 3, 3, 5], 0), 0);
  assert.equal(upperBound([1, 3, 3, 5], 3), 3);
  assert.equal(upperBound([1, 3, 3, 5], 5), 4);
  assert.equal(upperBound([], 1), 0);
});

test("lowerBound / upperBound agree with a linear scan", () => {
  const sorted = [0, 0, 2, 4, 4, 4, 7, 9, 9];
  for (let v = -1; v <= 10; v++) {
    const lower = sorted.findIndex((x) => x >= v);
    const upper = sorted.findIndex((x) => x > v);
    assert.equal(lowerBound(sorted, v), lower < 0 ? sorted.length : lower, `lower ${v}`);
    assert.equal(upperBound(sorted, v), upper < 0 ? sorted.length : upper, `upper ${v}`);
  }
});
