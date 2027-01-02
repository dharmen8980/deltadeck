import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { CHANGE_SCROLL_OFFSET_PX } from "../../src/lib/constants/layout.ts";
import { STICKY_OFFSET_PX } from "../../src/lib/layout/constants.ts";

// The TS constants are the source; styles/scroll-offsets.css holds their rem values.
const ROOT_FONT_PX = 16;
const css = readFileSync(new URL("../../src/styles/scroll-offsets.css", import.meta.url), "utf8");

function remOf(name: string): number {
  const m = css.match(new RegExp(`${name}:\\s*([\\d.]+)rem;`));
  assert.ok(m, `${name} not found`);
  return Number(m[1]);
}

test("scroll offsets: --change-scroll-offset matches CHANGE_SCROLL_OFFSET_PX", () => {
  assert.equal(remOf("--change-scroll-offset") * ROOT_FONT_PX, CHANGE_SCROLL_OFFSET_PX);
});

test("scroll offsets: --heading-scroll-offset matches STICKY_OFFSET_PX", () => {
  assert.equal(remOf("--heading-scroll-offset") * ROOT_FONT_PX, STICKY_OFFSET_PX);
});
