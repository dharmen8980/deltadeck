"use client";

import { useCallback, useEffect, useRef, type Dispatch, type RefObject, type SetStateAction } from "react";
import type { GitViewMode } from "@/components/git/git-context";
import { useSidebar } from "@/components/ui/sidebar";
import { navigate } from "@/hooks/use-route";
import { ancestors } from "@/lib/files/paths";
import { withExpanded } from "@/lib/shell/expanded";
import { searchRoute, type SearchTargetLike } from "@/lib/shell/search-route";

interface NavigationDeps {
  routePath: string;
  routeHl: string;
  hashRef: RefObject<string>;
  setGitView: ((v: { path: string; mode: GitViewMode } | null) => void) | undefined;
  setFilter: (f: string) => void;
  setExpanded: Dispatch<SetStateAction<Set<string>>>;
}

/** Opening files and folders from the sidebar, the breadcrumbs, the git feed and search; a new file
 * starts at the top unless a hash or highlight target scrolls for it. */
export function useShellNavigation({ routePath, routeHl, hashRef, setGitView, setFilter, setExpanded }: NavigationDeps) {
  const { setOpen, setOpenMobile, isMobile } = useSidebar();

  // Scroll to the top when switching files (unless a hash/hl target will scroll for us).
  const lastPath = useRef(routePath);
  useEffect(() => {
    if (lastPath.current !== routePath) {
      lastPath.current = routePath;
      if (!hashRef.current && !routeHl) window.scrollTo({ top: 0 });
    }
  }, [routePath, routeHl, hashRef]);

  const onOpen = useCallback(
    (path: string) => {
      navigate(path);
      if (isMobile) setOpenMobile(false);
    },
    [isMobile, setOpenMobile],
  );

  /** Uncommitted feed: open the file showing its changes since the last commit. */
  const onOpenGit = useCallback(
    (path: string) => {
      setGitView?.({ path, mode: "compare" });
      onOpen(path);
    },
    [setGitView, onOpen],
  );

  const onFolder = useCallback(
    (path: string) => {
      setFilter("");
      if (path) setExpanded((prev) => withExpanded(prev, [...ancestors(path), path]));
      if (isMobile) setOpenMobile(true);
      else setOpen(true);
      navigate(path);
      requestAnimationFrame(() => {
        document.querySelector(`[data-dir="${CSS.escape(path)}"]`)?.scrollIntoView({ block: "nearest" });
      });
    },
    [isMobile, setOpen, setOpenMobile, setFilter, setExpanded],
  );

  const onSearchSelect = useCallback((t: SearchTargetLike) => {
    navigate(t.path, searchRoute(t));
  }, []);

  return { onOpen, onOpenGit, onFolder, onSearchSelect };
}
