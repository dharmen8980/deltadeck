// The Hidden files dialog's groups as data (no DOM, no React, no "@/" imports): unit tested with
// node --test. Which sections show, their header eyes, help and empty lines, and the paths whose
// file counts are asked for.
import type { HiddenGroup, HiddenRow } from "../api/types/hiding.ts";
import {
  foldPath,
  GROUPS,
  groupRules,
  headerState,
  isPatternRow,
  listedRows,
  pageItems,
  patternRows,
  type BuiltinItem,
  type HeaderState,
} from "./hidden-items.ts";
import { builtinNode, groupKey, rowNode, ruleKey, userNode, withVisible, type NodeCtx, type PatternItem, type TNode, type UserItem } from "./hidden-tree.ts";

export type GroupLimits = Record<HiddenGroup, number>;

export interface SectionHeader {
  state: HeaderState;
  onChange: (visible: boolean) => void;
  disabled?: boolean;
  title?: string;
}

export interface Section {
  id: HiddenGroup;
  title: string;
  count: number;
  nodes: TNode[];
  total: number;
  header?: SectionHeader;
  help?: string;
  empty?: string;
}

/** The listing split by group. */
export interface GroupedRows {
  builtin: HiddenRow[];
  builtinItems: BuiltinItem[];
  dot: HiddenRow[];
  git: HiddenRow[];
  user: HiddenRow[];
  deny: HiddenRow[];
  /** user rows hidden by an exact choice (not by a pattern) */
  exactUser: HiddenRow[];
}

export function groupRows(rows: HiddenRow[]): GroupedRows {
  const of = (g: HiddenGroup) => rows.filter((r) => r.group === g);
  const builtin = of("builtin");
  const user = of("user");
  // sub-groups from every built-in row, then paged: a sub-group's toggle covers all its rows
  return { builtin, builtinItems: groupRules(builtin), dot: of("dot"), git: of("git"), user, deny: of("deny"), exactUser: user.filter((r) => !isPatternRow(r)) };
}

/** The user's patterns plus the ones removed this session (`sticky`, with the rows they matched). */
export function listPatterns(rules: string[], sticky: ReadonlyMap<string, HiddenRow[]>, userRows: HiddenRow[]): PatternItem[] {
  const inRules = new Set(rules.map(foldPath));
  return patternRows([...rules, ...[...sticky.keys()].filter((p) => !inRules.has(foldPath(p)))], userRows).map((p) => ({
    rule: p.rule,
    rows: p.rows.length ? p.rows : (sticky.get(p.rule) ?? []),
  }));
}

export const userItems = (patterns: PatternItem[], exactUser: HiddenRow[]): UserItem[] => [
  ...patterns.map((p) => ({ kind: "pattern" as const, ...p })),
  ...exactUser.map((row) => ({ kind: "row" as const, row })),
];

/** A dotfile or git-ignored header: all shown only while new ones are shown too. */
export function toggleHeaderState(hideNew: boolean, rows: HiddenRow[], visibleOf: (r: HiddenRow) => boolean): HeaderState {
  if (!hideNew && rows.every(visibleOf)) return "checked";
  return rows.some(visibleOf) ? "mixed" : "unchecked";
}

/** The hidden folders the listed rows show (each page, open sub-groups): their file counts are asked for. */
export function countPaths(g: GroupedRows, limit: GroupLimits, isOpen: (key: string) => boolean): string[] {
  const listed = [
    ...listedRows(pageItems(g.builtinItems, limit.builtin), (rule) => isOpen(ruleKey(rule))),
    ...(["dot", "git", "user", "deny"] as const).flatMap((k) => g[k].slice(0, limit[k])),
  ];
  return listed.filter((r) => r.dir && !r.visible).map((r) => r.path);
}

export interface SectionInput {
  g: GroupedRows;
  patterns: PatternItem[];
  limit: GroupLimits;
  hideDot: boolean;
  hideGit: boolean;
  gitAvailable: boolean;
  onDotHeader: (visible: boolean) => void;
  onGitHeader: (visible: boolean) => void;
}

/** The sections in GROUPS order; Built-in, Hidden by you and Protected only when they have rows. */
export function buildSections(ctx: NodeCtx, p: SectionInput): Section[] {
  const { g, limit } = p;
  const items = userItems(p.patterns, g.exactUser);
  const sections: Section[] = [];
  for (const { id, title } of GROUPS) {
    if (id === "builtin" && g.builtin.length) {
      sections.push({
        id,
        title,
        count: g.builtin.length,
        total: g.builtinItems.length,
        nodes: pageItems(g.builtinItems, limit.builtin).map((item) => builtinNode(ctx, item)),
        header: { state: headerState(withVisible(ctx, g.builtin)), onChange: (v) => ctx.setRows(groupKey("builtin"), g.builtin, v) },
      });
    } else if (id === "dot") {
      sections.push({
        id,
        title,
        count: g.dot.length,
        total: g.dot.length,
        nodes: g.dot.slice(0, limit.dot).map((r) => rowNode(ctx, r, true)),
        header: { state: toggleHeaderState(p.hideDot, g.dot, ctx.visibleOf), onChange: p.onDotHeader },
        help: p.hideDot ? "Names starting with \".\" are hidden" : "Names starting with \".\" are shown",
        empty: "No dotfiles",
      });
    } else if (id === "git" && (g.git.length || p.gitAvailable)) {
      sections.push({
        id,
        title,
        count: g.git.length,
        total: g.git.length,
        nodes: g.git.slice(0, limit.git).map((r) => rowNode(ctx, r, true)),
        header: {
          state: toggleHeaderState(p.hideGit, g.git, ctx.visibleOf),
          onChange: p.onGitHeader,
          disabled: !p.gitAvailable,
          title: p.gitAvailable ? undefined : "This folder is not in a git work tree, or git is not available.",
        },
        help: p.hideGit ? "New git-ignored files are hidden" : "New git-ignored files are shown",
        empty: "No git-ignored files",
      });
    } else if (id === "user" && items.length) {
      const state = headerState([
        ...p.patterns.map((x) => ({ group: "user" as const, visible: ctx.patternVisible(x.rule) })),
        ...withVisible(ctx, g.exactUser),
      ]);
      sections.push({
        id,
        title,
        count: items.length,
        total: items.length,
        nodes: items.slice(0, limit.user).map((item) => userNode(ctx, item)),
        header: { state, onChange: (v) => ctx.setPatterns(groupKey("user"), p.patterns, v, g.exactUser) },
      });
    } else if (id === "deny" && g.deny.length) {
      const nodes = g.deny.slice(0, limit.deny).map((r) => rowNode(ctx, r, false));
      sections.push({ id, title, count: g.deny.length, total: g.deny.length, nodes });
    }
  }
  return sections;
}
