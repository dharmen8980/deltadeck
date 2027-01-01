import { test } from "node:test";
import assert from "node:assert/strict";

import { diagramTitle } from "../../src/lib/diagrams/mermaid-render.ts";

test("diagram title: front matter, accTitle, or a title line", () => {
  assert.equal(diagramTitle('---\ntitle: "Flow"\n---\ngraph TD\nA-->B'), "Flow");
  assert.equal(diagramTitle("graph TD\naccTitle: Steps\nA-->B"), "Steps");
  assert.equal(diagramTitle("pie title Pets\n\"Dogs\": 3"), "Pets");
  assert.equal(diagramTitle("graph TD\nA-->B"), "");
});
