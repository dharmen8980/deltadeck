"use client";

// The visible git-ignored paths of the open folder (from /api/tree marks), for rows that are not
// built from the tree: search results and What's new. Set by the shell on each tree load.

import type { TreeResponse } from "@/lib/api";
import { createStore } from "@/lib/store/create-store";
import { useStore } from "@/lib/store/use-store";
import { ignoredPaths } from "@/lib/files/tree";

const EMPTY: ReadonlySet<string> = new Set();
const store = createStore<ReadonlySet<string>>(EMPTY);

export function setGitIgnored(tree: TreeResponse | null) {
  const next = tree ? ignoredPaths(tree) : EMPTY;
  if (next.size === 0 && store.get().size === 0) return;
  store.set(next);
}

/** The visible git-ignored files and folders (folder-relative paths). */
export function useGitIgnored(): ReadonlySet<string> {
  return useStore(store, EMPTY);
}
