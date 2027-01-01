// FR-HIDDEN-08 (ignore-list files read-only), FR-HIDDEN-09 / FR-EDIT-12 (a
// protected file is editable only when the server marks it `editable`, i.e. a
// revealed .env), size limit and editable kinds.
import { test } from "node:test";
import assert from "node:assert/strict";
import { editorLangFor, isEditable } from "../../src/lib/edit/editor-lang.ts";
import { EDIT_MAX_BYTES } from "../../src/lib/edit/constants.ts";

const md = { kind: "markdown" as const, size: 10 };

test("plain text kinds are editable; binary-ish kinds are not", () => {
  for (const kind of ["markdown", "mermaid", "code", "json", "csv", "text"] as const) assert.equal(isEditable({ kind, size: 1 }), true, kind);
  for (const kind of ["image", "pdf", "xlsx", "docx", "binary", "svg"] as const) {
    assert.equal(isEditable({ kind: kind as never, size: 1 }), false, kind);
  }
  assert.equal(isEditable(null), false);
  assert.equal(isEditable(undefined), false);
});

test("ignore-list files are read-only, even when the server says editable", () => {
  assert.equal(isEditable({ ...md, hidden: "ignore" }), false);
  assert.equal(isEditable({ ...md, hidden: "ignore", editable: true }), false);
});

test("protected files are read-only unless the server marks them editable (revealed .env)", () => {
  assert.equal(isEditable({ ...md, hidden: "deny" }), false);
  assert.equal(isEditable({ ...md, hidden: "deny", editable: false }), false);
  assert.equal(isEditable({ kind: "text", size: 10, hidden: "deny", editable: true }), true);
});

test("git-ignored, user-hidden and dotfiles stay editable", () => {
  for (const hidden of ["git", "user", "dot"] as const) assert.equal(isEditable({ ...md, hidden }), true, hidden);
});

test("the size limit: the server's when given, else 2 MB", () => {
  assert.equal(EDIT_MAX_BYTES, 2 * 1024 * 1024);
  assert.equal(isEditable({ kind: "text", size: EDIT_MAX_BYTES }), true);
  assert.equal(isEditable({ kind: "text", size: EDIT_MAX_BYTES + 1 }), false);
  assert.equal(isEditable({ kind: "text", size: 101 }, 100), false);
  assert.equal(isEditable({ kind: "text", size: 100 }, 100), true);
});

test("editor language: kind first, then a known extension, then special names", () => {
  assert.equal(editorLangFor("a.md", "md", "markdown"), "markdown");
  assert.equal(editorLangFor("a.json", "json", "json"), "json");
  assert.equal(editorLangFor("Dockerfile.yml", "yml", "code"), "yaml");
  assert.equal(editorLangFor("Dockerfile", "", "code"), "dockerfile");
  assert.equal(editorLangFor("Makefile", "", "text"), "shell");
  assert.equal(editorLangFor("notes", "", "text"), "plain");
});
