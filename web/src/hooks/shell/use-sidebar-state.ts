"use client";

import { useCallback, useState } from "react";
import type { FileKind } from "@/lib/api";
import { ancestors } from "@/lib/files/paths";
import type { SortMode } from "@/lib/files/tree";
import { usePref } from "@/lib/prefs/prefs";
import { changedOnlyPref, kindsPref, NO_KINDS, sortPref } from "@/lib/prefs/sidebar-prefs";
import { missingAny, toggledExpanded, withExpanded } from "@/lib/shell/expanded";

/** The sidebar's saved sort, type filter and "changed only" toggle, its name filter, and the
 * expanded folders (the folders leading to the open file open by themselves). */
export function useSidebarState(routePath: string) {
  const sort = usePref(sortPref, "name");
  const kinds = usePref(kindsPref, NO_KINDS);
  const changedOnly = usePref(changedOnlyPref, false);
  const [filter, setFilter] = useState("");
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());

  const changeKinds = useCallback((k: FileKind[]) => kindsPref.set(k), []);
  const changeSort = useCallback((s: SortMode) => sortPref.set(s), []);
  const changeChangedOnly = useCallback((on: boolean) => changedOnlyPref.set(on), []);

  // Auto-expand the folders leading to the open file (adjusting state during render).
  const [autoFor, setAutoFor] = useState<string | null>(null);
  if (autoFor !== routePath) {
    setAutoFor(routePath);
    const anc = ancestors(routePath);
    if (missingAny(expanded, anc)) setExpanded((prev) => withExpanded(prev, anc));
  }

  const onToggle = useCallback((path: string, open: boolean) => {
    setExpanded((prev) => toggledExpanded(prev, path, open));
  }, []);

  return { sort, kinds, changedOnly, changeSort, changeKinds, changeChangedOnly, filter, setFilter, expanded, setExpanded, onToggle };
}

export type SidebarState = ReturnType<typeof useSidebarState>;
