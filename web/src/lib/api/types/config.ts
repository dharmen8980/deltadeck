// Shapes of /api/config (types only).

export interface AppConfig {
  /** basename of the root; null when no folder is selected */
  root_name: string | null;
  /** full canonical path of the root; null when no folder is selected */
  root_path?: string | null;
  /** true when the server runs without a root: only /api/config and /api/roots* work */
  no_root?: boolean;
  /** the folder can be switched from the UI (false with --lock-root) */
  root_switch_enabled?: boolean;
  /** Per-launch token for mutating /api/roots/* and /api/seen/* (same-site requests only). */
  root_token?: string;
  /** the server keeps the "changed since you last looked" history for this folder (/api/seen*) */
  seen_enabled?: boolean;
  /** the folder is inside a git work tree and git is usable: /api/git/* (read-only) */
  git_enabled?: boolean;
  repo_prefix: string;
  search_max_bytes: number;
  /** served by the desktop app (its server takes no command-line options) */
  desktop?: boolean;
  version: string | number;
  /** Tier 3 editing (on unless --read-only). Absent on older servers: treat as false. */
  edit_enabled?: boolean;
  /** editing allowed but off for this folder (the data dir overlaps it): why */
  edit_off_reason?: string | null;
  /** Per-launch token for /api/edit/*, only present when editing is enabled. */
  edit_token?: string;
  deny_patterns?: string[];
  /** names the built-in deny patterns leave out (.env templates such as .env.example) */
  deny_except_patterns?: string[];
  /** the deny patterns those exceptions apply to (the built-in ones; --deny entries stay strict) */
  deny_lifted_patterns?: string[];
  ignore_patterns?: string[];
  upload_ext?: string[];
  upload_max_bytes?: number;
  /** largest file the editor opens and saves (absent on older servers: EDIT_MAX_BYTES) */
  edit_max_bytes?: number;
  /** protected (deny-list) files can be shown read-only on request (false with --no-reveal) */
  reveal_enabled?: boolean;
  /** this folder's hidden-file settings can be changed (off when the data dir overlaps it) */
  hiding_enabled?: boolean;
}
