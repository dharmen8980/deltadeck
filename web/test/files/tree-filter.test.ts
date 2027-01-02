import { test } from "node:test";
import assert from "node:assert/strict";

import type { FileEntry, FileKind } from "../../src/lib/api/types/files.ts";
import { countKinds, filterLabel, keepFile, matchFiles, recentFiles } from "../../src/lib/files/tree-filter.ts";

const file = (path: string, kind: FileKind = "text", mtime = 1): FileEntry => ({
  path,
  name: path.split("/").pop()!,
  size: 1,
  mtime,
  kind,
  ext: "txt",
});

const all = () => true;

test("keepFile: kinds, changed-only, and the open file stays", () => {
  const md = file("a.md", "markdown");
  const txt = file("b.txt");
  const none = { kinds: new Set<FileKind>(), changedOnly: false, changed: new Set<string>(), activePath: "" };
  assert.ok(keepFile(none)(md) && keepFile(none)(txt));
  const mdOnly = keepFile({ ...none, kinds: new Set<FileKind>(["markdown"]) });
  assert.deepEqual([mdOnly(md), mdOnly(txt)], [true, false]);
  const changed = keepFile({ ...none, changedOnly: true, changed: new Set(["a.md"]), activePath: "b.txt" });
  assert.deepEqual([changed(md), changed(txt), changed(file("c.txt"))], [true, true, false]);
});

test("countKinds counts per kind", () => {
  const m = countKinds([file("a.md", "markdown"), file("b.md", "markdown"), file("c.txt")]);
  assert.deepEqual([...m], [["markdown", 2], ["text", 1]]);
});

test("recentFiles: newest first, filtered, capped, input untouched", () => {
  const files = [file("old", "text", 1), file("new", "text", 3), file("mid", "text", 2), file("skip", "code", 9)];
  const keep = (f: FileEntry) => f.kind === "text";
  assert.deepEqual(recentFiles(files, keep, 2).map((f) => f.path), ["new", "mid"]);
  assert.equal(files[0].path, "old");
  assert.equal(recentFiles(files, all).length, 4);
});

test("matchFiles: every word, name matches first, then by path; null for an empty query", () => {
  const files = [file("docs/readme.md"), file("readme/notes.txt"), file("a/readme.txt"), file("other.txt")];
  assert.equal(matchFiles(files, "  ", all), null);
  assert.deepEqual(matchFiles(files, "README", all)?.map((f) => f.path), ["a/readme.txt", "docs/readme.md", "readme/notes.txt"]);
  assert.deepEqual(matchFiles(files, "readme txt", all)?.map((f) => f.path), ["a/readme.txt", "readme/notes.txt"]);
  assert.equal(matchFiles(files, "readme", all, 1)?.length, 1);
  assert.deepEqual(matchFiles(files, "readme", (f) => f.path !== "a/readme.txt")?.length, 2);
});

test("filterLabel names the active filters", () => {
  assert.equal(filterLabel(0, false), "Filter files");
  assert.equal(filterLabel(1, false), "Filter: 1 file type");
  assert.equal(filterLabel(3, true), "Filter: 3 file types, changed since viewed");
  assert.equal(filterLabel(0, true), "Filter: changed since viewed");
});
