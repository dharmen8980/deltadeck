// The header's git view toggles for the open file (pure, no "@/" imports: unit tested with node --test).
import type { FileInfo } from "../api/types/files.ts";
import type { GitStatusCode } from "../api/types/git.ts";
import type { GitViewMode } from "../git/git.ts";
import { canBlame } from "./file-version.ts";

/** What the header's git buttons show and do. */
export interface GitHeaderState {
  /** uncommitted status of the file, null when it is the same as in the last commit */
  status: GitStatusCode | null;
  mode: GitViewMode | null;
  canBlame: boolean;
  onMode: (m: GitViewMode | null) => void;
}

export interface GitLike {
  byPath: ReadonlyMap<string, { status: GitStatusCode }>;
  view: { path: string; mode: GitViewMode } | null;
  setView(v: { path: string; mode: GitViewMode } | null): void;
}

/** The git toggles for `path`: for the open file (not hidden, not in the editor), and for a file
 * deleted since the last commit. Undefined when git is off or nothing applies. */
export function gitHeaderFor(
  git: GitLike | null,
  path: string,
  openFile: FileInfo | null | undefined,
  editing: boolean,
): GitHeaderState | undefined {
  const entry = git && path ? (git.byPath.get(path) ?? null) : null;
  if (!git || editing || openFile?.hidden || (openFile?.path !== path && entry?.status !== "D")) return undefined;
  return {
    status: entry?.status ?? null,
    mode: git.view?.path === path ? git.view.mode : null,
    canBlame: canBlame(openFile, entry?.status),
    onMode: (m) => git.setView(m ? { path, mode: m } : null),
  };
}
