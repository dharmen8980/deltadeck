// FR-TREE-13 (drag to move: no-op in the same folder, a folder never into itself)
// plus Duplicate's free-name choice and Restore to...'s suggestion (FR-OPS-06).
import { test } from "node:test";
import assert from "node:assert/strict";
import { dropMovePlan, duplicateName, joinPath, restoredName, stemSplit } from "../../src/lib/edit/file-ops-plan.ts";

test("joinPath and stemSplit", () => {
  assert.equal(joinPath("", "a.md"), "a.md");
  assert.equal(joinPath("docs", "a.md"), "docs/a.md");
  assert.deepEqual(stemSplit("notes.md"), ["notes", ".md"]);
  assert.deepEqual(stemSplit("archive.tar.gz"), ["archive.tar", ".gz"]);
  assert.deepEqual(stemSplit(".env"), [".env", ""]);
  assert.deepEqual(stemSplit("Makefile"), ["Makefile", ""]);
});

test("dropping on the folder it is already in does nothing", () => {
  assert.deepEqual(dropMovePlan("docs/a.md", "docs", false), { kind: "same" });
  assert.deepEqual(dropMovePlan("a.md", "", false), { kind: "same" });
  assert.deepEqual(dropMovePlan("docs/sub", "docs", true), { kind: "same" });
});

test("a folder cannot be moved into itself or below itself", () => {
  assert.deepEqual(dropMovePlan("docs", "docs", true), { kind: "into-self" });
  assert.deepEqual(dropMovePlan("docs", "docs/sub/deeper", true), { kind: "into-self" });
});

test("a sibling whose name starts the same is not 'inside'", () => {
  assert.deepEqual(dropMovePlan("docs", "docs-old", true), { kind: "move", to: "docs-old/docs" });
});

test("moves keep the base name under the target folder, root included", () => {
  assert.deepEqual(dropMovePlan("docs/a.md", "notes", false), { kind: "move", to: "notes/a.md" });
  assert.deepEqual(dropMovePlan("docs/a.md", "", false), { kind: "move", to: "a.md" });
  assert.deepEqual(dropMovePlan("a/b", "c", true), { kind: "move", to: "c/b" });
});

test("duplicate picks the first free 'copy' name in the same folder", () => {
  const taken = new Set(["docs/a copy.md", "docs/a copy 2.md"]);
  assert.equal(duplicateName("docs/a.md", () => false), "a copy.md");
  assert.equal(duplicateName("docs/a.md", (p) => taken.has(p)), "a copy 3.md");
  assert.equal(duplicateName("Makefile", () => false), "Makefile copy");
});

test("duplicate gives up after 99 tries", () => {
  assert.equal(duplicateName("a.md", () => true), "a copy 99.md");
});

test("restore suggests '(restored)' before the extension, in the same folder", () => {
  assert.equal(restoredName("docs/a.md"), "docs/a (restored).md");
  assert.equal(restoredName("a.tar.gz"), "a.tar (restored).gz");
  assert.equal(restoredName("docs/Makefile"), "docs/Makefile (restored)");
  assert.equal(restoredName(".env"), ".env (restored)");
  assert.equal(restoredName("docs/sub"), "docs/sub (restored)");
});
