import { test } from "node:test";
import assert from "node:assert/strict";

import { pngScale, svgNaturalSize } from "../../src/lib/diagrams/svg-export.ts";
import { diagramTitle } from "../../src/lib/diagrams/mermaid-render.ts";

test("svg size: viewBox first, then width/height, else null", () => {
  assert.deepEqual(svgNaturalSize('<svg viewBox="0 0 120 80" width="10" height="10">'), { width: 120, height: 80 });
  assert.deepEqual(svgNaturalSize('<svg width="300px" height="150">'), { width: 300, height: 150 });
  assert.equal(svgNaturalSize('<svg viewBox="0 0 0 10">'), null);
  assert.equal(svgNaturalSize("<div>"), null);
});

test("png scale: 2x for small diagrams, capped by the canvas side and area", () => {
  assert.equal(pngScale(100, 100), 2);
  assert.equal(pngScale(16384, 100), 1);
  assert.ok(Math.abs(pngScale(20000, 20000) - Math.sqrt(1.2e8 / 4e8)) < 1e-12);
  assert.equal(pngScale(1e7, 1e7), 0.05);
});

test("diagram title: front matter, accTitle, or a title line", () => {
  assert.equal(diagramTitle('---\ntitle: "Flow"\n---\ngraph TD\nA-->B'), "Flow");
  assert.equal(diagramTitle("graph TD\naccTitle: Steps\nA-->B"), "Steps");
  assert.equal(diagramTitle("pie title Pets\n\"Dogs\": 3"), "Pets");
  assert.equal(diagramTitle("graph TD\nA-->B"), "");
});
