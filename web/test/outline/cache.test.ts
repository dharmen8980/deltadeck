import { test } from "node:test";
import assert from "node:assert/strict";
import { cachedOutline, cacheOutline, outlineCacheKey } from "../../src/lib/outline/cache.ts";
import type { OutlineSymbol } from "../../src/lib/outline/common.ts";

test("cache: keyed by path, mtime, size and content; least recently used goes first", () => {
  const sym: OutlineSymbol[] = [{ name: "a", kind: "function", line: 1, children: [] }];
  const k = outlineCacheKey("/a.py", 1, 10, "def a(): pass");
  assert.notEqual(k, outlineCacheKey("/a.py", 2, 10, "def a(): pass"));
  assert.notEqual(k, outlineCacheKey("/a.py", 1, 10, "def b(): pass"));
  assert.equal(k, outlineCacheKey("/a.py", 1, 10, "def a(): pass"));
  cacheOutline(k, sym);
  assert.equal(cachedOutline(k), sym);
  for (let i = 0; i < 23; i++) cacheOutline(`other${i}`, []);
  assert.equal(cachedOutline(k), sym); // touched: now the most recent
  cacheOutline("one-more", []);
  assert.equal(cachedOutline(k), sym);
  assert.equal(cachedOutline("other0"), undefined); // evicted
});
