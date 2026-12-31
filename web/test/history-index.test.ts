import { test } from "node:test";
import assert from "node:assert/strict";
import { canGo, idxOf, IDX_KEY, popped, pushed, stateFor } from "../src/lib/history-index.ts";

test("the position is read back from an entry's state", () => {
  assert.equal(idxOf(stateFor(3)), 3);
  assert.equal(idxOf({ __NA: true, ...stateFor(0) }), 0);
  for (const bad of [null, undefined, "3", {}, { [IDX_KEY]: -1 }, { [IDX_KEY]: 1.5 }, { [IDX_KEY]: "2" }]) assert.equal(idxOf(bad), null);
});

test("nothing to go to at the start", () => {
  assert.deepEqual(canGo({ idx: 0, max: 0 }), { back: false, forward: false });
});

test("push, back, forward, and a push that drops what was forward", () => {
  let pos = { idx: 0, max: 0 };
  pos = pushed(pos);
  pos = pushed(pos);
  assert.deepEqual(pos, { idx: 2, max: 2 });
  assert.deepEqual(canGo(pos), { back: true, forward: false });
  pos = popped(pos, 1);
  assert.deepEqual(canGo(pos), { back: true, forward: true });
  pos = popped(pos, 0);
  assert.deepEqual(canGo(pos), { back: false, forward: true });
  pos = popped(pos, 2);
  assert.deepEqual(canGo(pos), { back: true, forward: false });
  pos = popped(pos, 0);
  pos = pushed(pos);
  assert.deepEqual(pos, { idx: 1, max: 1 });
  assert.deepEqual(canGo(pos), { back: true, forward: false });
});

test("the Navigation API's answer wins when the browser has it", () => {
  const pos = { idx: 0, max: 0 };
  assert.deepEqual(canGo(pos, { canGoBack: true, canGoForward: false }), { back: true, forward: false });
  assert.deepEqual(canGo({ idx: 2, max: 3 }, { canGoBack: false, canGoForward: false }), { back: false, forward: false });
  assert.deepEqual(canGo({ idx: 2, max: 3 }, {}), { back: true, forward: true });
  assert.deepEqual(canGo({ idx: 2, max: 3 }, null), { back: true, forward: true });
});
