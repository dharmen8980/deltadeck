import { test } from "node:test";
import assert from "node:assert/strict";

import {
  CODE_THEME_DEFAULT,
  CODE_THEMES,
  COLOR_REPLACEMENTS,
  parseCodeTheme,
  serializeCodeTheme,
  shikiThemes,
} from "../../src/lib/highlight/code-theme.ts";

test("each option maps to its light and dark shiki themes", () => {
  assert.deepEqual(shikiThemes("default"), { light: "github-light", dark: "github-dark" });
  assert.deepEqual(shikiThemes("dracula"), { light: "github-light", dark: "dracula" });
  assert.deepEqual(shikiThemes("dark-plus"), { light: "light-plus", dark: "dark-plus" });
});

test("Default is the default, and unknown saved values fall back to it", () => {
  assert.equal(CODE_THEME_DEFAULT, "default");
  for (const bad of [null, "", "Dracula", "github-dark", "monokai", " dracula"]) assert.equal(parseCodeTheme(bad), "default");
  for (const c of CODE_THEMES) assert.equal(parseCodeTheme(c), c);
});

test("saving: the default removes the key, others round-trip", () => {
  assert.equal(serializeCodeTheme("default"), null);
  for (const c of CODE_THEMES) assert.equal(parseCodeTheme(serializeCodeTheme(c)), c);
});

test("colour replacements are lower-case keys (shiki looks them up lower-cased)", () => {
  assert.equal(COLOR_REPLACEMENTS.dracula?.["#6272a4"], "#7282b4");
  for (const map of Object.values(COLOR_REPLACEMENTS)) for (const k of Object.keys(map ?? {})) assert.equal(k, k.toLowerCase());
});
