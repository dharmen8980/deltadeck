import { test } from "node:test";
import assert from "node:assert/strict";
import { DOC_SKIP, FIND_SKIP, joinFlat, type FlatItem } from "../../src/lib/find/dom.ts";
import { spans } from "../helpers/find.ts";

const node = (t: string) => ({ t }) as unknown as Text;
const item = (text: string, block: unknown, pre = false): FlatItem => ({ node: node(text), text, block, pre });

test("documents skip their controls and the print-only diagram copy", () => {
  assert.ok(FIND_SKIP.split(",").includes(".mermaid-print"));
  for (const sel of [".no-print", "button", ".sr-only", "style"]) assert.ok(DOC_SKIP.split(",").includes(sel), sel);
});

test("flatten: a soft line break in a paragraph reads as a space, kept in preformatted text", () => {
  const flat = joinFlat([item("The quick brown\nfox", "p1"), item("item alpha\ncontinued", "li"), item("a\nb", "pre", true)]);
  assert.equal(flat.text, "The quick brown fox\nitem alpha continued\na\nb");
  assert.deepEqual(flat.starts, [0, 20, 41]);
  assert.deepEqual(spans(flat.text, "brown fox"), ["brown fox"]);
  assert.deepEqual(spans(flat.text, "alpha continued"), ["alpha continued"]);
});

test("flatten: <br> breaks the line inside a block", () => {
  const flat = joinFlat([item("Line one", "p"), { br: true }, item("two", "p"), { br: true }, { br: true }, item("three", "p")]);
  assert.equal(flat.text, "Line one\ntwo\nthree");
  assert.deepEqual(spans(flat.text, "onetwo"), []);
  assert.deepEqual(flat.starts, [0, 9, 13]);
});
