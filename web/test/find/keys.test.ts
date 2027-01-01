import { test } from "node:test";
import assert from "node:assert/strict";
import { MENU_ECHO_MS, SEED_MAX } from "../../src/lib/find/constants.ts";
import { findKeyAction, menuEchoFilter, seedFromSearch, seedFromSelection } from "../../src/lib/find/keys.ts";

const key = (k: string, mods: Partial<{ meta: boolean; ctrl: boolean; shift: boolean; alt: boolean }> = {}) => ({
  key: k,
  metaKey: !!mods.meta,
  ctrlKey: !!mods.ctrl,
  shiftKey: !!mods.shift,
  altKey: !!mods.alt,
});

test("find keys: Cmd on a Mac, Ctrl elsewhere", () => {
  assert.equal(findKeyAction(key("f", { meta: true }), true), "open");
  assert.equal(findKeyAction(key("f", { ctrl: true }), true), null);
  assert.equal(findKeyAction(key("f", { ctrl: true }), false), "open");
  assert.equal(findKeyAction(key("f", { meta: true }), false), null);
  assert.equal(findKeyAction(key("F", { ctrl: true }), false), "open");
});

test("find keys: next / previous, F3, and what is not ours", () => {
  assert.equal(findKeyAction(key("g", { meta: true }), true), "next");
  assert.equal(findKeyAction(key("G", { meta: true, shift: true }), true), "prev");
  assert.equal(findKeyAction(key("F3"), false), "next");
  assert.equal(findKeyAction(key("F3", { shift: true }), true), "prev");
  assert.equal(findKeyAction(key("f", { meta: true, shift: true }), true), null);
  assert.equal(findKeyAction(key("f", { meta: true, alt: true }), true), null);
  assert.equal(findKeyAction(key("f"), true), null);
  assert.equal(findKeyAction(key("k", { meta: true }), true), null);
  assert.equal(findKeyAction(key("f", { meta: true, ctrl: true }), true), null);
});

test("seedFromSelection: first non-blank line, trimmed, capped", () => {
  assert.equal(seedFromSelection("  foo bar \n baz"), "foo bar");
  assert.equal(seedFromSelection("\n\r\n  second\nthird"), "second");
  assert.equal(seedFromSelection("   \n  "), null);
  assert.equal(seedFromSelection(""), null);
  assert.equal(seedFromSelection(null), null);
  assert.equal(seedFromSelection("x".repeat(SEED_MAX + 50))?.length, SEED_MAX);
});

test("seed from the global search: words without quotes and wildcards, one phrase", () => {
  assert.equal(seedFromSearch("needle"), "needle");
  assert.equal(seedFromSearch('"exact phrase"'), "exact phrase");
  assert.equal(seedFromSearch("  conf*  'files' "), "conf files");
  assert.equal(seedFromSearch("Ünïcode Case"), "Ünïcode Case");
  assert.equal(seedFromSearch('"" * \'\''), null);
  assert.equal(seedFromSearch(""), null);
  assert.equal(seedFromSearch(undefined), null);
  assert.equal(seedFromSearch("x".repeat(SEED_MAX + 50))?.length, SEED_MAX);
});

test("menu echo: the desktop menu's copy of a handled shortcut is dropped, once", () => {
  let t = 1000;
  const f = menuEchoFilter(() => t);
  assert.equal(f.menu("open"), true); // a menu click with no key before it
  f.key("next");
  t += 50;
  assert.equal(f.menu("next"), false); // the echo
  assert.equal(f.menu("next"), true); // a second click runs
  f.key("next");
  assert.equal(f.menu("prev"), true); // another command is no echo
  f.key("open");
  t += MENU_ECHO_MS + 1;
  assert.equal(f.menu("open"), true); // too late to be an echo
});

test("find keys: a non-Latin layout uses the key's position", () => {
  assert.equal(findKeyAction({ ...key("а", { ctrl: true }), code: "KeyF" }, false), "open");
  assert.equal(findKeyAction({ ...key("π", { meta: true }), code: "KeyG" }, true), "next");
  assert.equal(findKeyAction({ ...key("Π", { meta: true, shift: true }), code: "KeyG" }, true), "prev");
  // a Latin layout with F elsewhere (Dvorak): the letter typed counts, not the position
  assert.equal(findKeyAction({ ...key("u", { meta: true }), code: "KeyF" }, true), null);
});
