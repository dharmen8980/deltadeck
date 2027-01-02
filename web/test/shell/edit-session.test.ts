import { test } from "node:test";
import assert from "node:assert/strict";

import type { FileInfo } from "../../src/lib/api/types/files.ts";
import { documentTitle, hasUnsavedUnder, movedSession, showsSession, type EditSession } from "../../src/lib/shell/edit-session.ts";

const file = { path: "a/b.md" } as FileInfo;
const edit: EditSession = { path: "a/b.md", session: 1, file };

test("showsSession: the session's path or the path it was renamed from", () => {
  assert.equal(showsSession(edit, "a/b.md"), true);
  assert.equal(showsSession({ ...edit, path: "a/c.md", from: "a/b.md" }, "a/b.md"), true);
  assert.equal(showsSession(edit, "a"), false);
});

test("hasUnsavedUnder: only with dirty edits in the path or below it", () => {
  assert.equal(hasUnsavedUnder(edit, true, "a/b.md"), true);
  assert.equal(hasUnsavedUnder(edit, true, "a"), true);
  assert.equal(hasUnsavedUnder(edit, true, "a/b"), false);
  assert.equal(hasUnsavedUnder(edit, false, "a"), false);
  assert.equal(hasUnsavedUnder(null, true, "a"), false);
});

test("movedSession keeps the session and records where it came from", () => {
  assert.deepEqual(movedSession(edit, "z.md"), { path: "z.md", from: "a/b.md", session: 1, file });
  assert.deepEqual(movedSession(edit, "z.md", "q.md"), { path: "z.md", from: "q.md", session: 1, file });
});

test("documentTitle: file and folder, a dot for unsaved edits", () => {
  assert.equal(documentTitle("a/b.md", "docs", false), "b.md · docs — DeltaDeck");
  assert.equal(documentTitle("a/b.md", "docs", true), "● b.md · docs — DeltaDeck");
  assert.equal(documentTitle("", null, false), "DeltaDeck");
  assert.equal(documentTitle("", "docs", false), "docs — DeltaDeck");
});
