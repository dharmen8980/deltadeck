// Shapes of /api/git/* (types only).

import type { FileKind } from "./files.ts";

/** M modified, A added (staged, not in HEAD), D deleted, R renamed, ?? untracked, U conflict. */
export type GitStatusCode = "M" | "A" | "D" | "R" | "??" | "U";

export interface GitStatusFile {
  path: string;
  status: GitStatusCode;
  /** renames: the path in the last commit (only when it is visible in this folder) */
  origPath: string | null;
  /** lines against the last commit; null when binary or not counted (too large, too many files) */
  added: number | null;
  removed: number | null;
  binary: boolean;
  kind: FileKind | null;
  /** null for deleted files */
  mtime: number | null;
  size: number | null;
}

export interface GitStatusResponse {
  /** abbreviated HEAD commit; null before the first commit */
  head: string | null;
  branch: string | null;
  /** the root inside the work tree, "" or "sub/dir/" */
  prefix: string;
  /** newest change first; deleted files last */
  files: GitStatusFile[];
  /** more changed files than the server lists */
  truncated: boolean;
}

export interface GitHeadBlob {
  oid: string;
  size: number;
  /** null when binary or too large */
  text: string | null;
  binary: boolean;
  tooLarge: boolean;
}

export interface GitFileResponse {
  path: string;
  /** null: no uncommitted change */
  status: GitStatusCode | null;
  origPath: string | null;
  /** the version in the last commit; null when the file is not in it */
  head: GitHeadBlob | null;
  headCommit: string | null;
  exists: boolean;
}

export interface GitBlameCommit {
  short: string;
  author: string;
  /** unix seconds */
  authorTime: number;
  summary: string;
  /** the line is not committed yet */
  uncommitted: boolean;
}

export interface GitBlameLine {
  line: number;
  commit: string;
  text: string;
}

export interface GitBlameResponse {
  path: string;
  start: number;
  /** lines in the file */
  total: number;
  /** false: the file is not in any commit yet */
  tracked: boolean;
  lines: GitBlameLine[];
  commits: Record<string, GitBlameCommit>;
}
