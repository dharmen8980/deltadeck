import { test } from "node:test";
import assert from "node:assert/strict";
import { appKeyAction, isAppCommand, shortcutLabel } from "../../src/lib/keys/app-keys.ts";
import { menuEchoFilter } from "../../src/lib/find/keys.ts";

const key = (k: string, mods: Partial<{ meta: boolean; ctrl: boolean; shift: boolean; alt: boolean }> = {}, code?: string) => ({
  key: k,
  metaKey: !!mods.meta,
  ctrlKey: !!mods.ctrl,
  shiftKey: !!mods.shift,
  altKey: !!mods.alt,
  code,
});

test("Cmd+I edits on a Mac, Ctrl+I elsewhere", () => {
  assert.equal(appKeyAction(key("i", { meta: true }), true), "edit");
  assert.equal(appKeyAction(key("I", { meta: true }), true), "edit");
  assert.equal(appKeyAction(key("i", { ctrl: true }), false), "edit");
  assert.equal(appKeyAction(key("i", { ctrl: true }), true), null);
  assert.equal(appKeyAction(key("i", { meta: true }), false), null);
  assert.equal(appKeyAction(key("i"), true), null);
});

test("Shift or Alt never count", () => {
  assert.equal(appKeyAction(key("i", { meta: true, shift: true }), true), null);
  assert.equal(appKeyAction(key("i", { meta: true, alt: true }), true), null);
  assert.equal(appKeyAction(key("[", { ctrl: true, shift: true }), false), null);
  assert.equal(appKeyAction(key("i", { meta: true, ctrl: true }), true), null);
});

test("Cmd/Ctrl+[ and ] go back and forward", () => {
  assert.equal(appKeyAction(key("[", { meta: true }), true), "back");
  assert.equal(appKeyAction(key("]", { meta: true }), true), "forward");
  assert.equal(appKeyAction(key("[", { ctrl: true }), false), "back");
  assert.equal(appKeyAction(key("]", { ctrl: true }), false), "forward");
});

test("other layouts: the physical key", () => {
  assert.equal(appKeyAction(key("ш", { meta: true }, "KeyI"), true), "edit");
  assert.equal(appKeyAction(key("ü", { meta: true }, "BracketLeft"), true), "back");
  assert.equal(appKeyAction(key("+", { meta: true }, "BracketRight"), true), "forward");
  assert.equal(appKeyAction(key("k", { meta: true }, "KeyK"), true), null);
});

test("menu commands come from a closed list", () => {
  for (const c of ["edit", "done", "back", "forward"]) assert.ok(isAppCommand(c));
  for (const c of ["", "open", "Back", null, 1, undefined]) assert.ok(!isAppCommand(c));
});

test("shortcut labels per platform", () => {
  assert.equal(shortcutLabel("edit", true, false), "⌘I");
  assert.equal(shortcutLabel("edit", false, true), "Ctrl+I");
  assert.equal(shortcutLabel("back", true, false), "⌘[");
  assert.equal(shortcutLabel("forward", true, true), "⌘]");
  assert.equal(shortcutLabel("back", false, true), "Ctrl+[");
  assert.equal(shortcutLabel("back", false, false), "Alt+←");
  assert.equal(shortcutLabel("forward", false, false), "Alt+→");
  assert.equal(shortcutLabel("done", false, false), "Esc");
});

test("a menu command right after the same key is its echo", () => {
  let t = 0;
  const echo = menuEchoFilter<"edit" | "back">(() => t);
  echo.key("back");
  t = 100;
  assert.equal(echo.menu("back"), false);
  assert.equal(echo.menu("back"), true);
  echo.key("edit");
  assert.equal(echo.menu("back"), true);
});
