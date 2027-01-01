"use client";

import { useCallback, useMemo, useState } from "react";
import { useSidebar } from "@/components/ui/sidebar";
import { useChanges } from "@/components/changes/changes-context";
import { useChangesSource } from "@/components/changes/whats-new";
import { useGit } from "@/components/git/git-context";
import { useUncommittedSource } from "@/components/git/uncommitted-source";
import { useHotkey } from "@/hooks/use-hotkey";
import { isTypingTarget } from "@/lib/keys/keys";
import type { TreeResponse } from "@/lib/api";

/** What's new, a view of the sidebar in place of the tree: its sources (changed since viewed,
 * uncommitted files), whether it shows, and its `w` shortcut. */
export function useTreeFeed(tree: TreeResponse | null, onOpenGit: (path: string) => void, changedCount: number) {
  const changesSource = useChangesSource(tree, useChanges());
  const gitSource = useUncommittedSource(useGit(), onOpenGit);
  const sources = useMemo(
    () => [changesSource, gitSource].filter((s): s is NonNullable<typeof s> => s !== null),
    [changesSource, gitSource],
  );
  /** the What's new entry's count: changed since viewed, else (git only) the uncommitted files */
  const count = changesSource ? changedCount : (gitSource?.items.length ?? 0);
  const [open, setOpen] = useState(false);
  const { open: sidebarOpen, openMobile, setOpen: setSidebarOpen, setOpenMobile, isMobile } = useSidebar();
  // w: open / close What's new (ignored while typing; n / p are the banner's, / is search).
  // With the sidebar hidden it always shows the feed, so one press is enough.
  useHotkey(
    useCallback(
      (e: KeyboardEvent) => {
        if (e.key !== "w" || e.metaKey || e.ctrlKey || e.altKey || e.repeat || e.defaultPrevented) return;
        if (isTypingTarget(e.target)) return;
        e.preventDefault();
        const shown = isMobile ? openMobile : sidebarOpen;
        if (!shown) {
          if (isMobile) setOpenMobile(true);
          else setSidebarOpen(true);
          setOpen(true);
        } else setOpen(!open);
      },
      [open, isMobile, openMobile, sidebarOpen, setOpenMobile, setSidebarOpen],
    ),
    { enabled: sources.length > 0 },
  );
  return {
    sources,
    count,
    /** the entry's tooltip names these */
    hasChanges: changesSource !== null,
    hasGit: gitSource !== null,
    show: open && sources.length > 0,
    setOpen,
  };
}
