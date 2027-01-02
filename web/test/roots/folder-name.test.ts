import { test } from "node:test";
import assert from "node:assert/strict";

import { folderName } from "../../src/lib/roots/folder-name.ts";

test("folderName: last segment, either separator, trailing ones ignored", () => {
  assert.equal(folderName("/home/me/docs"), "docs");
  assert.equal(folderName("/home/me/docs/"), "docs");
  assert.equal(folderName("C:\\Users\\me\\notes\\"), "notes");
  assert.equal(folderName("/"), "/");
});
