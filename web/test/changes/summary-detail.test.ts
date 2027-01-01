import { test } from "node:test";
import assert from "node:assert/strict";

import { summaryDetail } from "../../src/lib/changes/summary-detail.ts";

test("blocks: the total, and coloured parts for the kinds present", () => {
  assert.deepEqual(summaryDetail({ type: "blocks", total: 3, added: 2, modified: 0, removed: 1 }), {
    text: "3 blocks changed",
    parts: [
      { n: 2, label: "added", dot: "bg-emerald-500" },
      { n: 1, label: "removed", dot: "bg-red-500" },
    ],
  });
});

test("lines: changes and line counts, with parts only when the kinds are known", () => {
  assert.deepEqual(summaryDetail({ type: "lines", changes: 1, added: 4, removed: 2 }), { text: "1 change, +4 −2 lines" });
  const d = summaryDetail({ type: "lines", changes: 2, added: 4, removed: 2, kinds: { added: 3, modified: 1, removed: 0 } });
  assert.equal(d.text, "2 changes, +4 −2 lines");
  assert.deepEqual(d.parts?.map((p) => p.label), ["added", "edited"]);
});

test("whitespace, same, too many, new", () => {
  assert.deepEqual(summaryDetail({ type: "whitespace" }), { text: "only whitespace changed" });
  assert.equal(summaryDetail({ type: "whitespace", kinds: { added: 0, modified: 2, removed: 0 } }).lead, "only whitespace changed ·");
  assert.equal(summaryDetail({ type: "same" }).text, "same text, only rewritten");
  assert.equal(summaryDetail({ type: "too-many" }).text, "too many changes to compare quickly");
  assert.equal(summaryDetail({ type: "new" }).text, "new file");
});

test("size: grew / shrank / unchanged, with why it was not compared", () => {
  assert.equal(summaryDetail({ type: "size", delta: 0, tooLarge: true, noCopy: false }).text, "size unchanged · too large to compare");
  assert.match(summaryDetail({ type: "size", delta: 2048, tooLarge: false, noCopy: true }).text, /^grew by .+ · no earlier copy saved to compare$/);
  assert.match(summaryDetail({ type: "size", delta: -10, tooLarge: false, noCopy: false }).text, /^shrank by /);
});
