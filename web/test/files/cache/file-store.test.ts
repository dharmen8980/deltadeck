import { test } from "node:test";
import assert from "node:assert/strict";
import { FileStore } from "../../../src/lib/files/cache/file-store.ts";

const v1 = { mtime: 1.5, size: 10 };
const v2 = { mtime: 2.5, size: 12 };

test("FileStore answers only for the exact version it was read at", () => {
  const s = new FileStore(10, 1000);
  s.put("a.md", "content", v1, "one", 3);
  assert.equal(s.get("a.md", "content", v1), "one");
  assert.equal(s.get("a.md", "content", v2), undefined);
  assert.equal(s.get("a.md", "docx", v1), undefined);
  // a newer version drops what was read from the older one
  s.put("a.md", "content", v1, "one", 3);
  s.put("a.md", "csv:0", v1, "page", 4);
  s.put("a.md", "content", v2, "two", 3);
  assert.equal(s.get("a.md", "csv:0", v1), undefined);
  assert.equal(s.get("a.md", "content", v2), "two");
  assert.equal(s.bytes, 3);
});

test("FileStore drops the least recently used paths beyond its limits", () => {
  const s = new FileStore(2, 100, 60);
  s.put("a", "content", v1, "a", 10);
  s.put("b", "content", v1, "b", 10);
  s.get("a", "content", v1); // a is now the most recent
  s.put("c", "content", v1, "c", 10);
  assert.equal(s.get("b", "content", v1), undefined);
  assert.equal(s.get("a", "content", v1), "a");
  assert.equal(s.size, 2);
  // bytes: a large value pushes the others out, one over the item limit is not kept
  s.put("d", "content", v1, "d", 55);
  s.put("e", "content", v1, "e", 50);
  assert.equal(s.get("d", "content", v1), undefined);
  assert.equal(s.get("e", "content", v1), "e");
  assert.ok(s.bytes <= 100);
  s.put("f", "content", v1, "f", 61);
  assert.equal(s.get("f", "content", v1), undefined);
  // replacing a value with one too large to keep drops the old one too
  s.put("e", "content", v2, "e2", 61);
  assert.equal(s.get("e", "content", v1), undefined);
});

test("FileStore keeps only what was read from the version given", () => {
  const s = new FileStore(10, 1000);
  s.put("a.md", "content", v2, "new", 3);
  s.put("b.md", "content", v1, "old", 3);
  s.keepOnly("a.md", v2); // already read from the new version: kept
  s.keepOnly("b.md", v2);
  assert.equal(s.get("a.md", "content", v2), "new");
  assert.equal(s.get("b.md", "content", v1), undefined);
  assert.equal(s.size, 1);
  assert.equal(s.bytes, 3);
});

test("FileStore forgets a path and everything below a folder", () => {
  const s = new FileStore(10, 1000);
  s.put("docs/a.md", "content", v1, "a", 1);
  s.put("docs/sub/b.md", "content", v1, "b", 1);
  s.put("docs2/c.md", "content", v1, "c", 1);
  s.forget("docs");
  assert.equal(s.get("docs/a.md", "content", v1), undefined);
  assert.equal(s.get("docs/sub/b.md", "content", v1), undefined);
  assert.equal(s.get("docs2/c.md", "content", v1), "c");
  assert.equal(s.bytes, 1);
  s.clear();
  assert.equal(s.size, 0);
  assert.equal(s.bytes, 0);
});

test("FileStore drops older values of the path being written once over its byte limit", () => {
  const s = new FileStore(10, 100, 40);
  s.put("other", "content", v1, "o", 30);
  for (let i = 0; i < 10; i++) s.put("big.csv", `csv:${i}`, v1, `p${i}`, 30);
  assert.ok(s.bytes <= 100);
  assert.equal(s.get("other", "content", v1), undefined);
  assert.equal(s.get("big.csv", "csv:9", v1), "p9");
  assert.equal(s.get("big.csv", "csv:8", v1), "p8");
  assert.equal(s.get("big.csv", "csv:0", v1), undefined);
});
