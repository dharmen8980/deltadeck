"use client";

import { useMemo } from "react";
import type { FileEntry, FileKind, TreeResponse } from "@/lib/api";
import { changedDirsOf } from "@/lib/changes/change-rules";
import { filterFiles, type DirNode } from "@/lib/files/tree";
import { countKinds, keepFile, matchFiles, recentFiles } from "@/lib/files/tree-filter";

export interface TreeFilterInput {
  tree: TreeResponse | null;
  root: DirNode | null;
  /** file kinds to show; empty shows everything */
  kinds: FileKind[];
  /** "Changed since viewed" filter on (and the change history kept) */
  changedOnly: boolean;
  changed: ReadonlySet<string>;
  activePath: string;
  /** the sidebar's name filter */
  filter: string;
}

const NO_FILES: FileEntry[] = [];

/** The sidebar's filtered views of the tree: the folder tree, Recently changed, the name filter's
 * matches (null without a filter), and the counts the menus show. */
export function useTreeFilters({ tree, root: fullRoot, kinds, changedOnly, changed, activePath, filter }: TreeFilterInput) {
  const kindSet = useMemo(() => new Set(kinds), [kinds]);
  const changedDirs = useMemo(() => changedDirsOf(changed), [changed]);
  const keep = useMemo(
    () => keepFile({ kinds: kindSet, changedOnly, changed, activePath }),
    [kindSet, changedOnly, changed, activePath],
  );
  const root = useMemo(
    () => (fullRoot && (kindSet.size || changedOnly) ? filterFiles(fullRoot, keep) : fullRoot),
    [fullRoot, kindSet, changedOnly, keep],
  );
  const kindCounts = useMemo(() => countKinds(tree?.files ?? NO_FILES), [tree]);
  const recent = useMemo(() => (tree ? recentFiles(tree.files, keep) : NO_FILES), [tree, keep]);
  const filtered = useMemo(() => (tree ? matchFiles(tree.files, filter, keep) : null), [tree, filter, keep]);
  return { kindSet, changedDirs, root, kindCounts, recent, filtered };
}
