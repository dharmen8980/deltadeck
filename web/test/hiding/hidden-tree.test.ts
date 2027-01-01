import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import type { HiddenRow } from "../../src/lib/api/types/hiding.ts";
import { HIDDEN_CHILDREN_CAP, HIDDEN_LIST_CAP } from "../../src/lib/hiding/constants.ts";
import {
  builtinNode,
  childNodes,
  expandedFolder,
  findNode,
  keysOf,
  kindWord,
  markStale,
  nextVisible,
  plural,
  rowNode,
  safeId,
  userNode,
  type ChildList,
  type NodeCtx,
  type TNode,
} from "../../src/lib/hiding/hidden-tree.ts";

const row = (path: string, group: HiddenRow["group"], extra: Partial<HiddenRow> = {}): HiddenRow => ({
  path,
  name: path.split("/").pop() ?? path,
  dir: true,
  group,
  visible: false,
  ...extra,
});

/** A NodeCtx over plain maps; records setRows / setPatterns / setOpen / onOpen calls. */
function makeCtx(over: Partial<NodeCtx> & { open?: string[]; kids?: Record<string, ChildList> } = {}) {
  const calls: unknown[][] = [];
  const open = new Set(over.open ?? []);
  const ctx: NodeCtx = {
    enabled: true,
    visibleOf: (r) => r.visible,
    childVisible: () => false,
    busy: () => false,
    isOpen: (k) => open.has(k),
    setOpen: (k, o) => calls.push(["open", k, o]),
    count: () => undefined,
    children: (f) => over.kids?.[f],
    onOpen: (p, d) => calls.push(["onOpen", p, d]),
    patternVisible: () => false,
    setRows: (...a) => calls.push(["setRows", ...a]),
    setPatterns: (...a) => calls.push(["setPatterns", ...a]),
    ...over,
  };
  return { ctx, calls };
}

test("the caps in the dialog's notes match the server's limits", () => {
  const limits = readFileSync(new URL("../../../server/deltadeck/hiding/limits.py", import.meta.url), "utf8");
  assert.match(limits, new RegExp(`^ITEMS_MAX = ${HIDDEN_LIST_CAP}\\b`, "m"));
  assert.match(limits, new RegExp(`^HIDDEN_LIST_MAX = ${HIDDEN_CHILDREN_CAP}\\b`, "m"));
});

test("small helpers: plural, kindWord, safeId, expandedFolder, nextVisible", () => {
  assert.equal(plural(1, "item"), "1 item");
  assert.equal(plural(1200, "folder"), "1,200 folders");
  assert.equal(kindWord([row("a", "builtin"), row("b", "builtin")]), "folder");
  assert.equal(kindWord([row("a", "builtin", { dir: false })]), "file");
  assert.equal(kindWord([row("a", "builtin"), row("b", "builtin", { dir: false })]), "item");
  assert.match(safeId("row:a b/ü.txt-hint"), /^hf-[A-Za-z0-9_-]+$/);
  assert.equal(expandedFolder("row:a/b"), "a/b");
  assert.equal(expandedFolder("child:x\ny"), "x\ny");
  assert.equal(expandedFolder("rule:node_modules"), null);
  assert.equal(nextVisible({ checked: true }), false);
  assert.equal(nextVisible({ checked: false }), true);
  assert.equal(nextVisible({ checked: false, mixed: true }), true);
});

test("rowNode: a hidden folder expands, hints its count and choice, sub is the parent", () => {
  const { ctx, calls } = makeCtx({ count: () => ({ files: 3, more: false }) });
  const n = rowNode(ctx, row("src/build", "builtin", { choice: "hide" }), true);
  assert.equal(n.key, "row:src/build");
  assert.equal(n.sub, "src");
  assert.equal(n.hint, "3 files · hidden by you");
  assert.deepEqual(n.icon, { kind: "folder" });
  assert.equal(n.expanded, false);
  assert.equal(n.children, undefined);
  n.onActivate?.();
  n.check?.onChange(true);
  assert.deepEqual(calls[0], ["open", "row:src/build", true]);
  assert.equal(calls[1][0], "setRows");
  assert.equal(calls[1][1], "src/build");
});

test("rowNode: a visible file opens; protected rows get a lock and no eye", () => {
  const { ctx, calls } = makeCtx();
  const f = rowNode(ctx, row("a.txt", "dot", { dir: false, visible: true, kind: "text" }), true);
  assert.equal(f.onExpand, undefined);
  assert.equal(f.sub, undefined);
  assert.equal(f.hint, undefined);
  assert.deepEqual(f.icon, { kind: "file", fileKind: "text" });
  f.onActivate?.();
  assert.deepEqual(calls[0], ["onOpen", "a.txt", false]);
  const d = rowNode(ctx, row(".env", "deny", { dir: false }), true);
  assert.equal(d.check, undefined);
  assert.deepEqual(d.icon, { kind: "lock" });
  assert.equal(d.hint, "Protected");
  assert.equal(rowNode(ctx, row("x", "git", { extra: true, visible: true }), true).hint, "from --ignore");
});

test("rowNode: an eye is disabled while the folder's settings are off or its group is busy", () => {
  assert.equal(rowNode(makeCtx({ enabled: false }).ctx, row("a", "git"), true).check?.disabled, true);
  const busy = makeCtx({ busy: (k) => k === "group:git" || k === "a" }).ctx;
  const c = rowNode(busy, row("a", "git"), true).check!;
  assert.equal(c.disabled, true);
  assert.equal(c.busy, true);
});

test("childNodes: loading, error, empty, truncated notes", () => {
  assert.deepEqual(childNodes(makeCtx().ctx, "d", "builtin", true, "row:d")[0].note, "Loading...");
  const err = childNodes(makeCtx({ kids: { d: { error: "boom" } } }).ctx, "d", "builtin", true, "row:d")[0];
  assert.equal(err.note, "boom");
  assert.equal(err.noteError, true);
  const empty = childNodes(makeCtx({ kids: { d: { entries: [], truncated: true } } }).ctx, "d", "builtin", true, "row:d");
  assert.deepEqual(
    empty.map((n) => [n.key, n.note]),
    [
      ["row:d:empty", "Empty"],
      ["row:d:more", `Only the first ${HIDDEN_CHILDREN_CAP} are listed`],
    ],
  );
});

test("childNodes: showing a child unsticks its folder; nested hidden folders expand", () => {
  const kids: Record<string, ChildList> = {
    d: {
      entries: [
        { path: "d/x", name: "x", dir: true, reason: "ignore", rule: "x" },
        { path: "d/.env", name: ".env", dir: false, reason: "deny" },
      ],
      truncated: false,
    },
    "d/x": { entries: [{ path: "d/x/y", name: "y", dir: false, reason: "dot" }], truncated: false },
  };
  const { ctx, calls } = makeCtx({ kids, open: ["child:d/x"] });
  const [x, env] = childNodes(ctx, "d", "builtin", true, "row:d");
  assert.equal(x.hint, "On the viewer's ignore list (x)");
  assert.equal(x.children?.[0].key, "child:d/x/y");
  assert.equal(env.check, undefined);
  assert.equal(env.hint, "Protected");
  x.check?.onChange(true);
  const [, key, rows, visible, extra, unstick] = calls[0] as [string, string, HiddenRow[], boolean, HiddenRow[], string[]];
  assert.equal(key, "d/x");
  assert.deepEqual(rows[0], { path: "d/x", name: "x", dir: true, group: "builtin", visible: false, rule: "x" });
  assert.equal(visible, true);
  assert.deepEqual(extra, []);
  assert.deepEqual(unstick, ["d"]);
});

test("rowNode: nothing below a folder the user hid gets an eye", () => {
  const kids: Record<string, ChildList> = { d: { entries: [{ path: "d/a", name: "a", dir: false, reason: "user" }], truncated: false } };
  const hidden = rowNode(makeCtx({ kids, open: ["row:d"] }).ctx, row("d", "git", { choice: "hide" }), true);
  assert.equal(hidden.children?.[0].check, undefined);
  const builtin = rowNode(makeCtx({ kids, open: ["row:d"] }).ctx, row("d", "builtin"), true);
  assert.ok(builtin.children?.[0].check);
});

test("builtinNode: a rule sub-group with a tri-state eye over its rows", () => {
  const rows = [row("a/nm", "builtin", { rule: "nm", visible: true }), row("b/nm", "builtin", { rule: "nm" })];
  const { ctx, calls } = makeCtx({ open: ["rule:nm"] });
  const n = builtinNode(ctx, { kind: "rule", rule: "nm", rows });
  assert.equal(n.name, "nm");
  assert.equal(n.code, true);
  assert.equal(n.hint, "2 folders");
  assert.equal(n.check?.mixed, true);
  assert.equal(n.check?.label, "every nm");
  assert.deepEqual(n.children?.map((c) => c.key), ["row:a/nm", "row:b/nm"]);
  n.check?.onChange(true);
  assert.deepEqual(calls[0].slice(0, 4), ["setRows", "rule:nm", rows, true]);
});

test("userNode: a pattern that matches nothing does not expand", () => {
  const { ctx, calls } = makeCtx({ patternVisible: (r) => r === "*.log" });
  const none = userNode(ctx, { kind: "pattern", rule: "*.log", rows: [] });
  assert.equal(none.onActivate, undefined);
  assert.equal(none.onExpand, undefined);
  assert.equal(none.check?.checked, true);
  assert.equal(none.hint, "0 items");
  assert.deepEqual(none.icon, { kind: "pattern" });
  none.check?.onChange(false);
  assert.deepEqual(calls[0].slice(0, 2), ["setPatterns", "pattern:*.log"]);
  const some = userNode(makeCtx({ open: ["pattern:tmp"] }).ctx, { kind: "pattern", rule: "tmp", rows: [row("tmp", "user", { rule: "tmp" })] });
  assert.equal(some.children?.[0].check, undefined);
});

test("keysOf and findNode walk expanded nodes only and skip notes", () => {
  const nodes: TNode[] = [
    { key: "a", icon: null, name: "a", expanded: true, children: [{ key: "a1", icon: null, name: "" }, { key: "n", icon: null, name: "", note: "x" }] },
    { key: "b", icon: null, name: "b", expanded: false, children: [{ key: "b1", icon: null, name: "" }] },
  ];
  assert.deepEqual(keysOf(nodes), ["a", "a1", "b"]);
  assert.equal(findNode(nodes, "a1")?.key, "a1");
  assert.equal(findNode(nodes, "b1"), null);
});

test("markStale keeps listed children as stale and drops errors and loading", () => {
  const m = new Map<string, ChildList>([
    ["a", { entries: [], truncated: false }],
    ["b", { error: "x" }],
    ["c", "loading"],
  ]);
  assert.deepEqual([...markStale(m)], [["a", { entries: [], truncated: false, stale: true }]]);
});
