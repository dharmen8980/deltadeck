// Pure (no DOM, no React, no "@/" value imports): unit tested with node --test.
// The sidebar's file filters: file types, "changed since viewed", the name filter and Recently changed.
import type { FileEntry, FileKind } from "../api/types/files.ts";
import { FILTER_RESULT_LIMIT, RECENT_FILES_LIMIT } from "./constants.ts";
import { TREE_MESSAGES } from "../messages/tree.ts";
import { pluralSuffix } from "./format.ts";

/** Menu order and labels for the file type filter. */
export const KIND_LABELS: [FileKind, string][] = [
  ["markdown", "Markdown"],
  ["mermaid", "Mermaid"],
  ["image", "Images"],
  ["pdf", "PDF"],
  ["json", "JSON"],
  ["csv", "CSV"],
  ["xlsx", "Spreadsheets"],
  ["docx", "Word documents"],
  ["code", "Code"],
  ["text", "Text"],
  ["binary", "Other"],
];

export interface FileFilter {
  /** file kinds to show; empty shows everything */
  kinds: ReadonlySet<FileKind>;
  changedOnly: boolean;
  changed: ReadonlySet<string>;
  activePath: string;
}

/** File type and "changed since viewed" filters; the open file stays visible after a click. */
export const keepFile =
  ({ kinds, changedOnly, changed, activePath }: FileFilter) =>
  (f: FileEntry): boolean =>
    (!kinds.size || kinds.has(f.kind)) && (!changedOnly || changed.has(f.path) || f.path === activePath);

/** How many files of each kind (the file type menu's counts). */
export function countKinds(files: readonly FileEntry[]): Map<FileKind, number> {
  const m = new Map<FileKind, number>();
  for (const f of files) m.set(f.kind, (m.get(f.kind) ?? 0) + 1);
  return m;
}

/** The most recently modified files that pass `keep`, newest first. */
export function recentFiles(files: readonly FileEntry[], keep: (f: FileEntry) => boolean, limit = RECENT_FILES_LIMIT): FileEntry[] {
  return files
    .filter(keep)
    .sort((a, b) => b.mtime - a.mtime)
    .slice(0, limit);
}

/** Files whose path holds every word of `query` (case-insensitive), name matches first; null when
 * the query is empty. */
export function matchFiles(
  files: readonly FileEntry[],
  query: string,
  keep: (f: FileEntry) => boolean,
  limit = FILTER_RESULT_LIMIT,
): FileEntry[] | null {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return null;
  return files
    .filter((f) => {
      if (!keep(f)) return false;
      const p = f.path.toLowerCase();
      return terms.every((t) => p.includes(t));
    })
    .sort((a, b) => {
      const an = terms.every((t) => a.name.toLowerCase().includes(t)) ? 0 : 1;
      const bn = terms.every((t) => b.name.toLowerCase().includes(t)) ? 0 : 1;
      return an - bn || a.path.localeCompare(b.path);
    })
    .slice(0, limit);
}

/** The filter button's tooltip: what is filtered, or "Filter files". */
export function filterLabel(kindCount: number, changedOnly: boolean): string {
  const parts = [
    ...(kindCount ? [`${kindCount} file type${pluralSuffix(kindCount)}`] : []),
    ...(changedOnly ? ["changed since viewed"] : []),
  ];
  return parts.length ? `Filter: ${parts.join(", ")}` : TREE_MESSAGES.filterFiles;
}
