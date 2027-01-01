import assert from "node:assert/strict";
import test from "node:test";
import { createEmitter, createStore } from "../../src/lib/store/create-store.ts";

test("createEmitter: calls listeners in order with the arguments; unsubscribe; size", () => {
  const e = createEmitter<[string]>();
  const got: string[] = [];
  const off1 = e.subscribe((v) => got.push(`1:${v}`));
  e.subscribe((v) => got.push(`2:${v}`));
  assert.equal(e.size, 2);
  e.emit("a");
  off1();
  assert.equal(e.size, 1);
  e.emit("b");
  assert.deepEqual(got, ["1:a", "2:a", "2:b"]);
});

test("createStore: get, set, and listeners told on every set", () => {
  const s = createStore(1);
  let calls = 0;
  const off = s.subscribe(() => calls++);
  assert.equal(s.get(), 1);
  s.set(2);
  s.set(2);
  assert.equal(s.get(), 2);
  assert.equal(calls, 2);
  off();
  s.set(3);
  assert.equal(calls, 2);
});
