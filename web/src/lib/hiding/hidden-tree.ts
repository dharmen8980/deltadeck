// The Hidden files dialog's row tree as data (no DOM, no React, no "@/" imports): unit tested with
// node --test. A node names its icon (NodeIcon) and the dialog's RowTree draws it; every callback
// goes through the NodeCtx the dialog passes in.
import type { FileKind } from "../api/types/files.ts";
import type { HiddenCount, HiddenEntry, HiddenGroup, HiddenRow } from "../api/types/hiding.ts";
import { dirname } from "../files/paths.ts";
import { COMMON_MESSAGES } from "../messages/common.ts";
import { HIDING_MESSAGES } from "../messages/hiding.ts";
import { formatCount, headerState, hiddenLabel, type BuiltinItem, type HeaderState } from "./hidden-items.ts";

export type NodeIcon = { kind: "lock" } | { kind: "folder" } | { kind: "file"; fileKind: FileKind } | { kind: "pattern" } | null;

export interface CheckSpec {
  checked: boolean;
  mixed?: boolean;
  disabled: boolean;
  busy: boolean;
  /** what it shows or hides (".github", "every node_modules"): "Show …" / "Hide …" */
  label: string;
  onChange: (visible: boolean) => void;
}

export interface TNode {
  key: string;
  check?: CheckSpec;
  icon: NodeIcon;
  name: string;
  /** the name is a pattern, shown as code */
  code?: boolean;
  /** dimmed after the name (the parent folder) */
  sub?: string;
  hint?: string;
  title?: string;
  /** Enter or a click on the name */
  onActivate?: () => void;
  expanded?: boolean;
  /** set: the row expands (Right / Left) */
  onExpand?: (open: boolean) => void;
  children?: TNode[];
  /** a message line (loading, error, truncated) */
  note?: string;
  noteError?: boolean;
}

/** What a click (or Space) on an eye sets: hidden or mixed shows, shown hides. */
export const nextVisible = (spec: Pick<CheckSpec, "checked" | "mixed">) => !spec.checked || Boolean(spec.mixed);

/** A hidden folder's children (/api/hidden). stale: listed before a change; shown until the refetch lands. */
export type ChildList = { entries: HiddenEntry[]; truncated: boolean; stale?: boolean } | { error: string } | "loading";

export type PatternItem = { rule: string; rows: HiddenRow[] };
export type UserItem = ({ kind: "pattern" } & PatternItem) | { kind: "row"; row: HiddenRow };

/** Node and busy keys: a row, a child of an expanded folder, a built-in sub-group, a pattern, a group header. */
export const rowKey = (path: string) => `row:${path}`;
export const childKey = (path: string) => `child:${path}`;
export const ruleKey = (rule: string) => `rule:${rule}`;
export const patternKey = (rule: string) => `pattern:${rule}`;
export const groupKey = (group: HiddenGroup) => `group:${group}`;
/** The folder path of an expandable row or child key, or null. */
export function expandedFolder(key: string): string | null {
  const m = /^(?:row|child):([\s\S]*)$/.exec(key);
  return m ? m[1] : null;
}

/** What the tree needs from the dialog: current values and the changes it can make. */
export interface NodeCtx {
  enabled: boolean;
  /** a row's eye as shown (a change in flight wins) */
  visibleOf: (row: HiddenRow) => boolean;
  /** the eye of a path not listed as a row: in flight, changed this session, then listed */
  childVisible: (path: string) => boolean;
  busy: (key: string) => boolean;
  isOpen: (key: string) => boolean;
  setOpen: (key: string, open: boolean) => void;
  count: (path: string) => HiddenCount | undefined;
  children: (folder: string) => ChildList | undefined;
  onOpen: (path: string, isDir: boolean) => void;
  patternVisible: (rule: string) => boolean;
  setRows: (busyKey: string, rows: HiddenRow[], visible: boolean, extraSticky?: HiddenRow[], unstick?: string[]) => void;
  setPatterns: (busyKey: string, list: PatternItem[], visible: boolean, alsoRows?: HiddenRow[]) => void;
}

export function keysOf(nodes: TNode[], out: string[] = []): string[] {
  for (const n of nodes) {
    if (n.note) continue;
    out.push(n.key);
    if (n.expanded && n.children) keysOf(n.children, out);
  }
  return out;
}

export function findNode(nodes: TNode[], key: string): TNode | null {
  for (const n of nodes) {
    if (n.key === key) return n;
    if (n.expanded && n.children) {
      const hit = findNode(n.children, key);
      if (hit) return hit;
    }
  }
  return null;
}

/** A DOM id from a row key (paths can hold any character). */
export const safeId = (key: string) => `hf-${encodeURIComponent(key).replace(/[^A-Za-z0-9_-]/g, "_")}`;

export const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString()} ${n === 1 ? one : many}`;

export function kindWord(rows: HiddenRow[]): string {
  if (rows.every((r) => r.dir)) return "folder";
  if (rows.every((r) => !r.dir)) return "file";
  return "item";
}

export function rowIcon(r: { dir: boolean; kind?: FileKind }, locked: boolean): NodeIcon {
  if (locked) return { kind: "lock" };
  if (r.dir) return { kind: "folder" };
  return { kind: "file", fileKind: r.kind ?? "binary" };
}

const note = (key: string, text: string, error = false): TNode => ({ key, icon: null, name: "", note: text, ...(error ? { noteError: true } : {}) });

/** An expandable node's open state, toggle and children (built only while open). */
function expander(ctx: NodeCtx, key: string, kids: () => TNode[]) {
  return { expanded: ctx.isOpen(key), onExpand: (o: boolean) => ctx.setOpen(key, o), children: ctx.isOpen(key) ? kids() : undefined };
}

const toggle = (ctx: NodeCtx, key: string) => () => ctx.setOpen(key, !ctx.isOpen(key));

/** The children of an expanded hidden folder, or a loading / error note; `level` is the folder's key. */
export function childNodes(ctx: NodeCtx, folder: string, group: HiddenGroup, checkable: boolean, level: string): TNode[] {
  const list = ctx.children(folder);
  if (!list || list === "loading") return [note(`${level}:loading`, COMMON_MESSAGES.loading)];
  if ("error" in list) return [note(`${level}:error`, list.error, true)];
  const nodes: TNode[] = list.entries.map((e) => {
    const key = childKey(e.path);
    const locked = e.reason === "deny";
    const visible = ctx.childVisible(e.path);
    const asRow: HiddenRow = {
      path: e.path,
      name: e.name,
      dir: e.dir,
      group,
      visible,
      ...(e.rule ? { rule: e.rule } : {}),
      ...(e.kind ? { kind: e.kind } : {}),
      ...(e.ext !== undefined ? { ext: e.ext } : {}),
    };
    const canExpand = e.dir && !visible;
    return {
      key,
      icon: rowIcon(e, locked),
      name: e.name,
      hint: locked ? "Protected" : hiddenLabel(e.reason, e.rule),
      title: e.path,
      check:
        checkable && !locked
          ? {
              checked: visible,
              disabled: !ctx.enabled || ctx.busy(groupKey(group)),
              busy: ctx.busy(e.path),
              label: e.path,
              // the folder becomes partly shown and leaves the listing (its other items get their own rows)
              onChange: (v) => ctx.setRows(e.path, [asRow], v, [], [folder]),
            }
          : undefined,
      onActivate: canExpand ? toggle(ctx, key) : () => ctx.onOpen(e.path, e.dir),
      ...(canExpand ? expander(ctx, key, () => childNodes(ctx, e.path, group, checkable, key)) : {}),
    };
  });
  if (!nodes.length) nodes.push(note(`${level}:empty`, HIDING_MESSAGES.empty));
  if (list.truncated) nodes.push(note(`${level}:more`, HIDING_MESSAGES.childrenTruncated));
  return nodes;
}

function rowHint(r: HiddenRow, visible: boolean, count: HiddenCount | undefined): string | undefined {
  const why =
    r.group === "deny"
      ? "Protected"
      : r.extra
        ? "from --ignore"
        : r.choice === "show"
          ? "shown by you"
          : r.choice === "hide"
            ? "hidden by you"
            : "";
  return [r.dir && !visible ? formatCount(count) : "", why].filter(Boolean).join(" · ") || undefined;
}

/** A listed row; a hidden folder expands to its children. */
export function rowNode(ctx: NodeCtx, r: HiddenRow, checkable: boolean): TNode {
  const key = rowKey(r.path);
  const visible = ctx.visibleOf(r);
  const locked = r.group === "deny";
  const canExpand = r.dir && !visible;
  // nothing below a folder you hid can be shown (the server answers 400)
  const childCheckable = checkable && (r.group === "builtin" || r.group === "dot" || r.group === "git") && r.choice !== "hide";
  return {
    key,
    icon: rowIcon(r, locked),
    name: r.name,
    sub: dirname(r.path) || undefined,
    hint: rowHint(r, visible, ctx.count(r.path)),
    title: r.path,
    check:
      checkable && !locked
        ? {
            checked: visible,
            disabled: !ctx.enabled || ctx.busy(groupKey(r.group)),
            busy: ctx.busy(r.path),
            label: r.path,
            onChange: (v) => ctx.setRows(r.path, [r], v),
          }
        : undefined,
    onActivate: canExpand ? toggle(ctx, key) : () => ctx.onOpen(r.path, r.dir),
    ...(canExpand ? expander(ctx, key, () => childNodes(ctx, r.path, r.group, childCheckable, key)) : {}),
  };
}

export const triState = (s: HeaderState) => ({ checked: s === "checked", mixed: s === "mixed" });

/** Rows with their eyes as shown, for headerState. */
export const withVisible = (ctx: NodeCtx, list: HiddenRow[]) => list.map((r) => ({ group: r.group, visible: ctx.visibleOf(r) }));

/** A built-in row, or a sub-group of the rows one rule hides. */
export function builtinNode(ctx: NodeCtx, item: BuiltinItem): TNode {
  if (item.kind === "row") return rowNode(ctx, item.row, true);
  const key = ruleKey(item.rule);
  return {
    key,
    icon: { kind: "folder" },
    name: item.rule,
    code: true,
    title: `Everything hidden by ${item.rule}`,
    hint: plural(item.rows.length, kindWord(item.rows)),
    check: {
      ...triState(headerState(withVisible(ctx, item.rows))),
      disabled: !ctx.enabled || ctx.busy(groupKey("builtin")),
      busy: ctx.busy(key),
      label: `every ${item.rule}`,
      onChange: (v) => ctx.setRows(key, item.rows, v),
    },
    onActivate: toggle(ctx, key),
    ...expander(ctx, key, () => item.rows.map((r) => rowNode(ctx, r, true))),
  };
}

/** An exact user choice, or one of the user's patterns (its rows listed without eyes). */
export function userNode(ctx: NodeCtx, item: UserItem): TNode {
  if (item.kind === "row") return rowNode(ctx, item.row, true);
  const key = patternKey(item.rule);
  const has = item.rows.length > 0;
  return {
    key,
    icon: { kind: "pattern" },
    name: item.rule,
    code: true,
    title: `Your pattern ${item.rule}`,
    hint: plural(item.rows.length, "item"),
    check: {
      checked: ctx.patternVisible(item.rule),
      disabled: !ctx.enabled || ctx.busy(groupKey("user")),
      busy: ctx.busy(key),
      label: `everything ${item.rule} hides`,
      onChange: (v) => ctx.setPatterns(key, [item], v),
    },
    onActivate: has ? toggle(ctx, key) : undefined,
    ...(has ? expander(ctx, key, () => item.rows.map((r) => rowNode(ctx, r, false))) : {}),
  };
}

/** Marks every listed child list stale (they are refetched while expanded); drops loading and errors. */
export const markStale = (m: Map<string, ChildList>) =>
  new Map(
    [...m].flatMap(([k, v]): [string, ChildList][] => (typeof v === "object" && "entries" in v ? [[k, { ...v, stale: true }]] : [])),
  );
