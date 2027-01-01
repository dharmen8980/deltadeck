// FR-EDITOR-07 (JSON problem with line/column).
import { test } from "node:test";
import assert from "node:assert/strict";
import { jsonProblem } from "../../src/lib/edit/json-problem.ts";

test("valid JSON has no problem", () => {
  assert.equal(jsonProblem('{"a": [1, 2]}'), null);
  assert.equal(jsonProblem("  42\n"), null);
});

test("an empty document is a problem at 1:1", () => {
  assert.deepEqual(jsonProblem(""), { message: "The document is empty.", line: 1, col: 1 });
  assert.deepEqual(jsonProblem(" \n\t"), { message: "The document is empty.", line: 1, col: 1 });
});

test("invalid JSON reports the line and column of the error", () => {
  const p = jsonProblem('{\n  "a": 1\n  "b": 2\n}');
  assert.ok(p);
  assert.equal(p.line, 3);
  assert.equal(p.col, 3);
  assert.ok(p.message.length > 0);
});

test("an error message without a position falls back to the last line", () => {
  // V8 reports an unexpected token with a text excerpt, not a position.
  const p = jsonProblem('{\n  "a": 1,\n  "b": x\n}');
  assert.ok(p);
  assert.equal(p.line, 4);
  assert.equal(p.col, 1);
});

test("a truncated document points at (or near) its end", () => {
  const text = '{\n  "a": [1, 2';
  const p = jsonProblem(text);
  assert.ok(p);
  assert.equal(p.line, 2);
  assert.ok(p.col >= 1 && p.col <= text.split("\n")[1].length + 1);
});
