// FR-HIDDEN-09: a protected file's contents show only after "Show contents", per
// path, for this session only (in memory, never saved).
import { test } from "node:test";
import assert from "node:assert/strict";
import { confirmReveal, isRevealConfirmed, subscribeReveal } from "../../src/lib/hiding/reveal-confirmed.ts";

test("nothing is confirmed at first", () => {
  assert.equal(isRevealConfirmed(".env"), false);
});

test("confirming one path reveals only that path and notifies listeners", () => {
  let calls = 0;
  const off = subscribeReveal(() => calls++);
  confirmReveal("app/.env");
  assert.equal(isRevealConfirmed("app/.env"), true);
  assert.equal(isRevealConfirmed(".env"), false);
  assert.equal(isRevealConfirmed("app/.env.local"), false);
  assert.equal(isRevealConfirmed("APP/.ENV"), false);
  assert.equal(calls, 1);
  off();
  confirmReveal("other.pem");
  assert.equal(calls, 1);
});
