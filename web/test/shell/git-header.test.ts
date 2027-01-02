import { test } from "node:test";
import assert from "node:assert/strict";

import type { FileInfo } from "../../src/lib/api/types/files.ts";
import type { GitStatusCode } from "../../src/lib/api/types/git.ts";
import { gitHeaderFor, type GitLike } from "../../src/lib/shell/git-header.ts";

const file = (path: string, extra: Partial<FileInfo> = {}) => ({ path, kind: "code", size: 10, ...extra }) as FileInfo;

function git(entries: Record<string, GitStatusCode>, view: GitLike["view"] = null) {
  const calls: unknown[] = [];
  const g: GitLike = {
    byPath: new Map(Object.entries(entries).map(([p, status]) => [p, { status }])),
    view,
    setView: (v) => calls.push(v),
  };
  return { g, calls };
}

test("gitHeaderFor: off without git, in the editor, for hidden or other files", () => {
  const { g } = git({});
  assert.equal(gitHeaderFor(null, "a.ts", file("a.ts"), false), undefined);
  assert.equal(gitHeaderFor(g, "a.ts", file("a.ts"), true), undefined);
  assert.equal(gitHeaderFor(g, "a.ts", file("a.ts", { hidden: "git" }), false), undefined);
  assert.equal(gitHeaderFor(g, "a.ts", file("b.ts"), false), undefined);
  assert.equal(gitHeaderFor(g, "a.ts", null, false), undefined);
});

test("gitHeaderFor: the open file's status, mode and blame", () => {
  const { g, calls } = git({ "a.ts": "M" }, { path: "a.ts", mode: "blame" });
  const h = gitHeaderFor(g, "a.ts", file("a.ts"), false);
  assert.ok(h);
  assert.equal(h.status, "M");
  assert.equal(h.mode, "blame");
  assert.equal(h.canBlame, true);
  h.onMode("compare");
  h.onMode(null);
  assert.deepEqual(calls, [{ path: "a.ts", mode: "compare" }, null]);
});

test("gitHeaderFor: a file deleted since the last commit, no blame", () => {
  const { g } = git({ "gone.ts": "D" }, { path: "other", mode: "compare" });
  const h = gitHeaderFor(g, "gone.ts", null, false);
  assert.ok(h);
  assert.equal(h.status, "D");
  assert.equal(h.mode, null);
  assert.equal(h.canBlame, false);
});
