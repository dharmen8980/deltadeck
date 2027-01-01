// Shapes of /api/hidden, /api/hiding* (types only).

import type { FileKind, HiddenReason } from "./files.ts";

/** A child of a hidden folder (/api/hidden). Folders are listed when opened. */
export interface HiddenEntry {
  path: string;
  name: string;
  dir: boolean;
  reason: HiddenReason;
  /** "user": the user pattern that hides this exact path; "ignore": the ignore pattern its name matched */
  rule?: string;
  /** rule is an --ignore pattern */
  extra?: boolean;
  /** "show" or "hide": the user's choice for this exact path */
  choice?: "show" | "hide";
  kind?: FileKind;
  ext?: string;
  size?: number;
  mtime?: number;
}

export interface HiddenListResponse {
  path: string;
  reason: HiddenReason;
  entries: HiddenEntry[];
  truncated: boolean;
}

/** A folder's hidden-file settings (GET /api/hiding), kept by the server in its data dir. */
export interface HidingState {
  root: string;
  /** false when the data dir overlaps the folder: nothing can be changed (`disabled_reason` says why) */
  enabled: boolean;
  disabled_reason: string | null;
  version: number;
  hide_git: boolean;
  /** names starting with "." are hidden (on by default) */
  hide_dot: boolean;
  git_available: boolean;
  /** the user's patterns, as stored ("*.log", "/docs/old") */
  rules: string[];
  /** exact paths the user chose to show (on the ignore list, dotfiles or git-ignored) */
  show: string[];
  /** exact paths the user chose to hide */
  hide: string[];
  /** --ignore / DELTADECK_IGNORE patterns */
  extra: string[];
  /** always hidden (.git, temp files) */
  always: string[];
  deny: string[];
  limits: { max_rules: number; max_rule_len: number; max_add: number; max_paths: number; max_choices: number };
  /** only on the SSE "hiding" event: the tab that made the change */
  client?: string;
}

/** POST /api/hiding/update body; every field but `root` is optional. */
export interface HidingUpdate {
  hide_git?: boolean;
  hide_dot?: boolean;
  add_rules?: string[];
  remove_rules?: string[];
  /** folder-relative paths to show or hide (at most `limits.max_paths` together) */
  show?: string[];
  hide?: string[];
}

export interface HidingUpdateResult extends HidingState {
  /** pending: the server answered before working out what changed (a big folder); the tree fills in through "change" events */
  applied: { hidden: string[]; shown: string[]; truncated?: boolean; pending?: boolean };
}

export type HiddenGroup = "builtin" | "dot" | "git" | "user" | "deny";

/** One row of the Hidden files dialog (GET /api/hiding/items): a topmost hidden item, a shown one, or a visible dotfile or git-ignored one. */
export interface HiddenRow {
  path: string;
  name: string;
  dir: boolean;
  group: HiddenGroup;
  /** eye open: it shows in the sidebar */
  visible: boolean;
  rule?: string;
  /** rule is an --ignore pattern */
  extra?: boolean;
  choice?: "show" | "hide";
  kind?: FileKind;
  ext?: string;
}

export interface HiddenItems {
  root: string;
  version: number;
  hide_git: boolean;
  hide_dot: boolean;
  git_available: boolean;
  rows: HiddenRow[];
  truncated: boolean;
}

/** Files below a hidden item (GET /api/hiding/count); null: the server ran out of time, ask again. */
export type HiddenCount = { files: number; more: boolean } | null;
