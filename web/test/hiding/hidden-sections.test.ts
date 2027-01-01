import { test } from "node:test";
import assert from "node:assert/strict";

import type { HiddenRow } from "../../src/lib/api/types/hiding.ts";
import { buildSections, countPaths, groupRows, listPatterns, toggleHeaderState, userItems, type GroupLimits, type SectionInput } from "../../src/lib/hiding/hidden-sections.ts";
import type { NodeCtx } from "../../src/lib/hiding/hidden-tree.ts";

const row = (path: string, group: HiddenRow["group"], extra: Partial<HiddenRow> = {}): HiddenRow => ({
  path,
  name: path.split("/").pop() ?? path,
  dir: true,
  group,
  visible: false,
  ...extra,
});

const ALL: GroupLimits = { builtin: 200, dot: 200, git: 200, user: 200, deny: 200 };

function makeCtx(calls: unknown[][] = []): NodeCtx {
  return {
    enabled: true,
    visibleOf: (r) => r.visible,
    childVisible: () => false,
    busy: () => false,
    isOpen: () => false,
    setOpen: () => undefined,
    count: () => undefined,
    children: () => undefined,
    onOpen: () => undefined,
    patternVisible: () => false,
    setRows: (...a) => calls.push(["setRows", ...a]),
    setPatterns: (...a) => calls.push(["setPatterns", ...a]),
  };
}

const input = (rows: HiddenRow[], over: Partial<SectionInput> = {}): SectionInput => ({
  g: groupRows(rows),
  patterns: [],
  limit: ALL,
  hideDot: true,
  hideGit: false,
  gitAvailable: false,
  onDotHeader: () => undefined,
  onGitHeader: () => undefined,
  ...over,
});

test("groupRows splits by group; exact user rows leave out pattern rows", () => {
  const g = groupRows([row("a", "builtin"), row("b", "user", { choice: "hide" }), row("c", "user", { rule: "c" }), row(".x", "dot")]);
  assert.deepEqual(g.builtin.map((r) => r.path), ["a"]);
  assert.deepEqual(g.user.map((r) => r.path), ["b", "c"]);
  assert.deepEqual(g.exactUser.map((r) => r.path), ["b"]);
  assert.deepEqual(g.dot.map((r) => r.path), [".x"]);
  assert.equal(g.builtinItems.length, 1);
});

test("listPatterns: removed patterns stay listed with the rows they matched", () => {
  const gone = [row("old.log", "user", { rule: "*.log" })];
  const out = listPatterns(["tmp"], new Map([["*.log", gone], ["TMP", []]]), [row("tmp", "user", { rule: "tmp" })]);
  assert.deepEqual(
    out.map((p) => [p.rule, p.rows.map((r) => r.path)]),
    [
      ["tmp", ["tmp"]],
      ["*.log", ["old.log"]],
    ],
  );
  assert.deepEqual(userItems(out, [row("x", "user", { choice: "hide" })]).map((i) => i.kind), ["pattern", "pattern", "row"]);
});

test("toggleHeaderState: all shown only while new ones are shown too", () => {
  const vis = (r: HiddenRow) => r.visible;
  const on = [row("a", "git", { visible: true })];
  assert.equal(toggleHeaderState(false, on, vis), "checked");
  assert.equal(toggleHeaderState(true, on, vis), "mixed");
  assert.equal(toggleHeaderState(true, [row("a", "git")], vis), "unchecked");
  assert.equal(toggleHeaderState(false, [], vis), "checked");
  assert.equal(toggleHeaderState(true, [], vis), "unchecked");
});

test("countPaths: hidden folders on the listed pages and in open sub-groups", () => {
  const rows = [
    ...[1, 2, 3, 4].map((i) => row(`p${i}/nm`, "builtin", { rule: "nm" })),
    row("b", "builtin", { visible: true }),
    row("g1", "git"),
    row("g2", "git"),
    row("f", "git", { dir: false }),
  ];
  const g = groupRows(rows);
  assert.deepEqual(countPaths(g, { ...ALL, git: 1 }, () => false), ["g1"]);
  assert.deepEqual(countPaths(g, ALL, (k) => k === "rule:nm"), ["p1/nm", "p2/nm", "p3/nm", "p4/nm", "g1", "g2"]);
});

test("buildSections: Dotfiles always; Git-ignored when available or listed; others when they have rows", () => {
  const ids = (rows: HiddenRow[], over: Partial<SectionInput> = {}) => buildSections(makeCtx(), input(rows, over)).map((s) => s.id);
  assert.deepEqual(ids([]), ["dot"]);
  assert.deepEqual(ids([], { gitAvailable: true }), ["dot", "git"]);
  assert.deepEqual(ids([row("a", "builtin"), row("g", "git"), row(".env", "deny")]), ["builtin", "dot", "git", "deny"]);
  assert.deepEqual(ids([], { patterns: [{ rule: "*.log", rows: [] }] }), ["dot", "user"]);
});

test("buildSections: help, empty lines and the git header's availability", () => {
  const [dot, git] = buildSections(makeCtx(), input([], { gitAvailable: false, hideDot: false, hideGit: true, g: groupRows([row("g", "git")]) }));
  assert.equal(dot.help, "Names starting with \".\" are shown");
  assert.equal(dot.empty, "No dotfiles");
  assert.equal(dot.header?.state, "checked");
  assert.equal(git.help, "New git-ignored files are hidden");
  assert.equal(git.header?.disabled, true);
  assert.equal(git.header?.title, "This folder is not in a git work tree, or git is not available.");
  const [, avail] = buildSections(makeCtx(), input([], { gitAvailable: true }));
  assert.equal(avail.header?.disabled, false);
  assert.equal(avail.header?.title, undefined);
  assert.equal(avail.empty, "No git-ignored files");
});

test("buildSections: pages rows, counts and totals; Protected has no header", () => {
  const rows = [...[1, 2, 3].map((i) => row(`.d${i}`, "dot")), ...[1, 2, 3, 4].map((i) => row(`p${i}/nm`, "builtin", { rule: "nm" })), row(".env", "deny")];
  const s = buildSections(makeCtx(), input(rows, { limit: { ...ALL, dot: 2 } }));
  const builtin = s.find((x) => x.id === "builtin")!;
  assert.deepEqual([builtin.count, builtin.total, builtin.nodes.length], [4, 1, 1]);
  const dot = s.find((x) => x.id === "dot")!;
  assert.deepEqual([dot.count, dot.total, dot.nodes.length], [3, 3, 2]);
  assert.equal(s.find((x) => x.id === "deny")!.header, undefined);
});

test("buildSections: the Built-in and Hidden-by-you headers change all their rows", () => {
  const calls: unknown[][] = [];
  const exact = row("x", "user", { choice: "hide" });
  const patterns = [{ rule: "*.log", rows: [] }];
  const s = buildSections(makeCtx(calls), input([row("a", "builtin"), exact], { patterns }));
  s.find((x) => x.id === "builtin")!.header!.onChange(true);
  s.find((x) => x.id === "user")!.header!.onChange(true);
  assert.deepEqual(calls[0].slice(0, 2), ["setRows", "group:builtin"]);
  assert.deepEqual(calls[1], ["setPatterns", "group:user", patterns, true, [exact]]);
});
