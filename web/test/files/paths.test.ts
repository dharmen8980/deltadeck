import { test } from "node:test";
import assert from "node:assert/strict";

import { crumbsOf, folderOf } from "../../src/lib/files/paths.ts";
import { topLevelDirs } from "../../src/lib/files/tree.ts";

test("folderOf: a folder or the root is itself, a file its folder", () => {
  assert.equal(folderOf("a/b", true), "a/b");
  assert.equal(folderOf("", false), "");
  assert.equal(folderOf("a/b.md", false), "a");
  assert.equal(folderOf("b.md", false), "");
});

test("crumbsOf: one crumb per segment", () => {
  assert.deepEqual(crumbsOf(""), []);
  assert.deepEqual(crumbsOf("a/b.md"), [
    { name: "a", path: "a" },
    { name: "b.md", path: "a/b.md" },
  ]);
});

test("topLevelDirs: the root's own folders, sorted", () => {
  assert.deepEqual(topLevelDirs(["", "b", "a/c", "a"]), ["a", "b"]);
});
