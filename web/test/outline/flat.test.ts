import { test } from "node:test";
import assert from "node:assert/strict";
import type { OutlineSymbol } from "../../src/lib/outline/common.ts";
import { activeSymbol, byLine, flattenOutline } from "../../src/lib/outline/flat.ts";

const tree: OutlineSymbol[] = [
  {
    name: "A",
    kind: "class",
    line: 1,
    endLine: 20,
    children: [
      { name: "f", kind: "method", line: 3, endLine: 8, children: [] },
      { name: "g", kind: "method", line: 10, endLine: 18, children: [{ name: "inner", kind: "function", line: 12, endLine: 14, children: [] }] },
    ],
  },
  { name: "b", kind: "function", line: 25, endLine: 30, children: [] },
  { name: "section", kind: "section", line: 40, children: [] },
];

test("flattenOutline: preorder with depth and parent", () => {
  const flat = flattenOutline(tree);
  assert.deepEqual(
    flat.map((s) => [s.id, s.name, s.depth, s.parent, s.hasChildren]),
    [
      ["o0", "A", 0, -1, true],
      ["o1", "f", 1, 0, false],
      ["o2", "g", 1, 0, true],
      ["o3", "inner", 2, 2, false],
      ["o4", "b", 0, -1, false],
      ["o5", "section", 0, -1, false],
    ],
  );
});

test("activeSymbol: innermost symbol containing the line", () => {
  const flat = flattenOutline(tree);
  const order = byLine(flat);
  const at = (line: number) => {
    const i = activeSymbol(flat, order, line);
    return i === -1 ? null : flat[i].name;
  };
  assert.equal(at(0), null); // above the first symbol
  assert.equal(at(1), "A");
  assert.equal(at(5), "f");
  assert.equal(at(9), "A"); // between methods: back to the class
  assert.equal(at(13), "inner");
  assert.equal(at(16), "g");
  assert.equal(at(22), "A"); // after everything ended: the last one above
  assert.equal(at(26), "b");
  assert.equal(at(1000), "section"); // no end line: runs on
});

test("byLine: sorts by line, preorder for ties", () => {
  const flat = flattenOutline([
    { name: "z", kind: "function", line: 9, children: [] },
    { name: "a", kind: "class", line: 2, children: [{ name: "a2", kind: "method", line: 2, children: [] }] },
  ]);
  assert.deepEqual(byLine(flat).map((i) => flat[i].name), ["a", "a2", "z"]);
});
