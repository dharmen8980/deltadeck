// FR-EDITOR-07 (JSON problem with line/column) and FR-EDITOR-12 (pasted images:
// assets/image-YYYYMMDD-HHMMSS.<ext>, linked relative to the document).
import { test } from "node:test";
import assert from "node:assert/strict";
import { jsonProblem } from "../src/lib/json-problem.ts";
import { imageAssetsDir, imageLinks, imageStamp, pastedImageName } from "../src/lib/pasted-images.ts";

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

test("images go to an assets folder beside the document", () => {
  assert.equal(imageAssetsDir("docs/guide"), "docs/guide/assets");
  assert.equal(imageAssetsDir(""), "assets");
});

test("the stamp is local YYYYMMDD-HHMMSS, zero padded", () => {
  assert.equal(imageStamp(new Date(2026, 0, 2, 3, 4, 5)), "20260102-030405");
  assert.equal(imageStamp(new Date(2026, 11, 31, 23, 59, 59)), "20261231-235959");
});

test("image names: extension from the type, then the file name, else png; numbered when several", () => {
  const when = "20260102-030405";
  assert.equal(pastedImageName({ type: "image/png", name: "" }, when, 0, 1), "image-20260102-030405.png");
  assert.equal(pastedImageName({ type: "image/jpeg", name: "x.jpeg" }, when, 0, 1), "image-20260102-030405.jpg");
  assert.equal(pastedImageName({ type: "image/svg+xml", name: "" }, when, 0, 1), "image-20260102-030405.svg");
  assert.equal(pastedImageName({ type: "image/bmp", name: "Shot.BMP" }, when, 0, 1), "image-20260102-030405.bmp");
  assert.equal(pastedImageName({ type: "image/x-unknown", name: "noext" }, when, 0, 1), "image-20260102-030405.png");
  assert.equal(pastedImageName({ type: "image/gif", name: "" }, when, 0, 2), "image-20260102-030405-1.gif");
  assert.equal(pastedImageName({ type: "image/webp", name: "" }, when, 1, 2), "image-20260102-030405-2.webp");
});

test("links are relative to the document's folder, angle-bracketed when needed", () => {
  assert.deepEqual(imageLinks(["docs/assets/image-1.png", "docs/assets/image-2.png"], "docs"), [
    "![](assets/image-1.png)",
    "![](assets/image-2.png)",
  ]);
  assert.deepEqual(imageLinks(["assets/a.png"], ""), ["![](assets/a.png)"]);
  assert.deepEqual(imageLinks(["docs/assets/my image (1).png"], "docs"), ["![](<assets/my image (1).png>)"]);
  // A path outside the document's folder stays root-relative.
  assert.deepEqual(imageLinks(["other/assets/a.png"], "docs"), ["![](other/assets/a.png)"]);
  assert.deepEqual(imageLinks([], "docs"), []);
});
