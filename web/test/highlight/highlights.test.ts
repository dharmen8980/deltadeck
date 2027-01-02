import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

import { HIGHLIGHTS } from "../../src/lib/highlight/highlights.ts";

test("highlights: every name in the table has a ::highlight rule in src/styles/", () => {
  const dir = new URL("../../src/styles/", import.meta.url);
  const css = readdirSync(dir).map((f) => readFileSync(new URL(f, dir), "utf8")).join("\n");
  for (const { name } of Object.values(HIGHLIGHTS)) {
    assert.ok(css.includes(`::highlight(${name})`), name);
  }
});

test("highlights: find paints over search and change marks, current over all", () => {
  assert.ok(HIGHLIGHTS.findAll.priority > HIGHLIGHTS.search.priority);
  assert.ok(HIGHLIGHTS.findAll.priority > HIGHLIGHTS.changeWord.priority);
  assert.ok(HIGHLIGHTS.findCurrent.priority > HIGHLIGHTS.findAll.priority);
});
