import { test } from "node:test";
import assert from "node:assert/strict";
import { LruCache } from "../../../src/lib/files/cache/lru-cache.ts";

test("LruCache drops the least recently used entry beyond its size", () => {
  const c = new LruCache<string, number>(2);
  c.set("a", 1);
  c.set("b", 2);
  assert.equal(c.get("a"), 1); // a is now the most recent
  c.set("c", 3);
  assert.equal(c.get("b"), undefined);
  assert.equal(c.get("a"), 1);
  assert.equal(c.get("c"), 3);
  assert.equal(c.size, 2);
});

test("LruCache keeps the total weight within its limit", () => {
  const c = new LruCache<string, string>(10, 10, (v) => v.length);
  c.set("a", "xxxx");
  c.set("b", "xxxx");
  c.set("c", "xxxx"); // 12 > 10: a goes
  assert.equal(c.get("a"), undefined);
  assert.equal(c.size, 2);
  c.set("big", "x".repeat(11)); // heavier than the limit: not kept, nothing else lost
  assert.equal(c.get("big"), undefined);
  assert.equal(c.size, 2);
  c.set("b", "x"); // replacing frees the old weight
  c.set("d", "xxxxx");
  assert.deepEqual([c.get("b"), c.get("c"), c.get("d")], ["x", "xxxx", "xxxxx"]);
});

test("LruCache delete forgets a value", () => {
  const c = new LruCache<string, number>(3);
  c.set("a", 1);
  c.delete("a");
  c.delete("missing");
  assert.equal(c.get("a"), undefined);
  assert.equal(c.size, 0);
});

test("LruCache ttl: an old value reads as missing but keeps its place until evicted", () => {
  let now = 1000;
  const c = new LruCache<string, number>(2, Infinity, undefined, { ttlMs: 100, now: () => now });
  c.set("a", 1);
  now += 100;
  assert.equal(c.get("a"), 1); // exactly ttl old: still live
  now += 1;
  assert.equal(c.get("a"), undefined);
  assert.equal(c.peek("a"), undefined);
  assert.equal(c.has("a"), false);
  assert.equal(c.size, 1);
  c.set("a", 2); // set again: fresh
  assert.equal(c.get("a"), 2);
});

test("LruCache peek / has leave the eviction order alone; get refreshes it", () => {
  const c = new LruCache<string, number>(2);
  c.set("a", 1);
  c.set("b", 2);
  assert.equal(c.peek("a"), 1);
  assert.ok(c.has("a"));
  c.set("c", 3); // "a" is still the oldest
  assert.equal(c.has("a"), false);
  c.get("b");
  c.set("d", 4); // "b" was refreshed: "c" goes
  assert.deepEqual([c.has("b"), c.has("c"), c.has("d")], [true, false, true]);
});
