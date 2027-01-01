import { test } from "node:test";
import assert from "node:assert/strict";

import { contentBox, firstHeading, pageCss, prefersLandscape } from "../../src/lib/print/layout.ts";

test("content box: the paper less the margins, turned for landscape", () => {
  assert.deepEqual(contentBox("a4", false), { contentW: 178, contentH: 263 });
  assert.deepEqual(contentBox("a4", true), { contentW: 265, contentH: 176 });
  const letter = contentBox("letter", false);
  assert.ok(Math.abs(letter.contentW - 183.9) < 1e-9 && Math.abs(letter.contentH - 245.4) < 1e-9);
});

test("page css: @page size and margins, the printable box as vars", () => {
  const css = pageCss("letter", true);
  assert.match(css, /^@page \{ size: letter landscape; margin: 18mm 16mm 16mm 16mm; \}\n/);
  assert.match(pageCss("a4", false), /size: A4 portrait;/);
  assert.match(pageCss("a4", false), /:root \{ --pdf-content-w: 178mm; --pdf-content-h: 263mm; \}/);
});

test("auto orientation: landscape only for a diagram that prints clearly larger", () => {
  assert.equal(prefersLandscape([3000, 800], null, "a4"), true);
  assert.equal(prefersLandscape([800, 3000], null, "a4"), false);
  // about as large either way: portrait stays
  assert.equal(prefersLandscape([1000, 1000], 80, "a4"), false);
});

test("first heading: the first ATX h1 outside fences, as plain text", () => {
  assert.deepEqual(firstHeading("# Title *here*\n\ntext"), { text: "Title here", first: true });
  assert.deepEqual(firstHeading("intro\n\n# [Link](x.md) `code` #"), { text: "Link code", first: false });
  assert.deepEqual(firstHeading("```\n# not a heading\n```\n# Real"), { text: "Real", first: false });
  assert.equal(firstHeading("## only h2\ntext"), null);
  assert.equal(firstHeading("# <br>"), null);
});
