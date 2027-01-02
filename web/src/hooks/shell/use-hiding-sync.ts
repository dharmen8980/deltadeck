"use client";

import { useCallback, useEffect, useMemo } from "react";
import type { AppConfig, HidingState, TreeResponse } from "@/lib/api";
import { forgetFileInfo } from "@/lib/files/file-cache";
import { buildTree, withoutHidden } from "@/lib/files/tree";
import { emitHiddenChanged } from "@/lib/hiding/events";
import { setGitIgnored } from "@/lib/hiding/git-ignored";
import { clearOptimistic, pruneOptimistic, useOptimisticHidden } from "@/lib/hiding/optimistic";
import { setHidingState } from "@/lib/hiding/state-store";

/** Hidden-file settings (per folder, kept by the server: /api/hiding): reset on a folder change,
 * and the handler of the live `hiding` event. */
export function useHidingSync(config: AppConfig | null) {
  const hidingRoot = config && !config.no_root ? (config.root_path ?? null) : null;
  useEffect(() => {
    setHidingState(null);
    clearOptimistic();
  }, [hidingRoot]);
  const onHidingEvent = useCallback(
    (state: HidingState) => {
      if (state.root !== hidingRoot) return;
      forgetFileInfo();
      setHidingState(state);
      emitHiddenChanged(state.client ?? null);
    },
    [hidingRoot],
  );
  return { hidingRoot, onHidingEvent };
}

/** The tree the sidebar shows: hides just asked for leave it at once; the server's tree drops them
 * a moment later. Each new tree also prunes the optimistic hides and updates the git-ignored marks. */
export function useViewTree(tree: TreeResponse | null) {
  const optimistic = useOptimisticHidden();
  useEffect(() => {
    if (!tree) return;
    pruneOptimistic(tree);
    setGitIgnored(tree);
  }, [tree]);
  const viewTree = useMemo(
    () => (tree ? withoutHidden(tree, optimistic.paths) : null),
    [tree, optimistic],
  );
  const root = useMemo(() => (viewTree ? buildTree(viewTree) : null), [viewTree]);
  return { viewTree, root };
}
