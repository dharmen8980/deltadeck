import { test } from "node:test";
import assert from "node:assert/strict";

import type { ChangeEvent } from "../../src/lib/api/types/files.ts";
import { openFileChange, touchedPaths } from "../../src/lib/shell/live-event.ts";

const ev = (p: Partial<ChangeEvent>): ChangeEvent => ({
  version: 1,
  added: [],
  modified: [],
  deleted: [],
  renames: [],
  dirs_changed: false,
  ...p,
});

test("touchedPaths: added, modified, deleted, then rename pairs", () => {
  const e = ev({ added: ["a"], modified: ["m"], deleted: ["d"], renames: [{ from: "f", to: "t" }, { from: "g", to: "u" }] });
  assert.deepEqual(touchedPaths(e), ["a", "m", "d", "f", "t", "g", "u"]);
});

test("openFileChange: rename wins over the other lists", () => {
  const e = ev({ renames: [{ from: "x.md", to: "y.md" }], added: ["x.md"], modified: ["x.md"] });
  assert.deepEqual(openFileChange(e, "x.md"), { type: "renamed", to: "y.md" });
});

test("openFileChange: added, then deleted (the file or a parent folder), then modified", () => {
  assert.deepEqual(openFileChange(ev({ added: ["x"], deleted: ["x"] }), "x"), { type: "added" });
  assert.deepEqual(openFileChange(ev({ deleted: ["d"], modified: ["d/x"] }), "d/x"), { type: "deleted" });
  assert.equal(openFileChange(ev({ deleted: ["d"] }), "dx"), null);
  assert.deepEqual(openFileChange(ev({ modified: ["x"] }), "x"), { type: "modified" });
  assert.equal(openFileChange(ev({ modified: ["y"], renames: [{ from: "y", to: "x" }] }), "x"), null);
});
