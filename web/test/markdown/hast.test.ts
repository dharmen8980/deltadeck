import { test } from "node:test";
import assert from "node:assert/strict";

import { changeAttrs, codeLang, hastText, type HastLike } from "../../src/lib/markdown/hast.ts";

const text = (value: string): HastLike => ({ type: "text", value });

test("hast: text of nested nodes", () => {
  const node: HastLike = { type: "element", tagName: "code", children: [text("a "), { type: "element", children: [text("b")] }] };
  assert.equal(hastText(node), "a b");
  assert.equal(hastText(undefined), "");
});

test("hast: change attributes of a block, with or without its lines", () => {
  assert.equal(changeAttrs({ type: "element", properties: {} }), null);
  assert.deepEqual(changeAttrs({ type: "element", properties: { dataChange: "added" } }), { "data-change": "added" });
  assert.deepEqual(changeAttrs({ type: "element", properties: { dataChange: "modified", dataChangeLines: 3 } }), {
    "data-change": "modified",
    "data-change-lines": "3",
  });
});

test("hast: fence language from the class list or string", () => {
  assert.equal(codeLang({ type: "element", properties: { className: ["hljs", "language-ts"] } }), "ts");
  assert.equal(codeLang({ type: "element", properties: { className: "x language-mermaid" } }), "mermaid");
  assert.equal(codeLang({ type: "element", properties: {} }), "");
});
