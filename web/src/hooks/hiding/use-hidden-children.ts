"use client";

// Expanded rows of the Hidden files dialog and the children of expanded hidden folders (lazy,
// /api/hidden). Expanded folders not listed yet, or listed before a change (stale), are fetched (again).

import { useCallback, useEffect, useRef, useState } from "react";
import { api, errorMessage } from "@/lib/api";
import { expandedFolder, markStale, type ChildList } from "@/lib/hiding/hidden-tree";

export function useHiddenChildren() {
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const [children, setChildren] = useState<Map<string, ChildList>>(() => new Map());
  const inflight = useRef(new Set<string>());

  useEffect(() => {
    for (const key of expanded) {
      const path = expandedFolder(key);
      if (path === null) continue;
      const have = children.get(path);
      if ((have && !(typeof have === "object" && "stale" in have && have.stale)) || inflight.current.has(path)) continue;
      inflight.current.add(path);
      api
        .hidden(path)
        .then(
          (res) => setChildren((c) => new Map(c).set(path, { entries: res.entries, truncated: res.truncated })),
          (e: unknown) => setChildren((c) => new Map(c).set(path, { error: errorMessage(e) })),
        )
        .finally(() => inflight.current.delete(path));
    }
  }, [expanded, children]);

  const setOpen = (key: string, open: boolean) =>
    setExpanded((s) => {
      const next = new Set(s);
      if (open) next.add(key);
      else next.delete(key);
      return next;
    });

  /** After a change: listed children are refetched while expanded. */
  const stale = useCallback(() => setChildren(markStale), []);

  return { expanded, children, setOpen, stale };
}
