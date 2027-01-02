"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/** What's new rows on screen (summaries are only computed for those), by their `data-feed-path`. */
export function useVisibleRows(): { visible: ReadonlySet<string>; observe: (el: HTMLElement | null) => (() => void) | undefined } {
  const [visible, setVisible] = useState<ReadonlySet<string>>(() => new Set());
  const io = useRef<IntersectionObserver | null>(null);
  useEffect(() => {
    const obs = new IntersectionObserver((entries) => {
      setVisible((prev) => {
        let next: Set<string> | null = null;
        for (const e of entries) {
          const p = (e.target as HTMLElement).dataset.feedPath;
          if (p === undefined || e.isIntersecting === prev.has(p)) continue;
          next ??= new Set(prev);
          if (e.isIntersecting) next.add(p);
          else next.delete(p);
        }
        return next ?? prev;
      });
    });
    io.current = obs;
    for (const el of document.querySelectorAll<HTMLElement>("[data-feed-path]")) obs.observe(el);
    return () => {
      obs.disconnect();
      io.current = null;
    };
  }, []);
  // A ref callback with a cleanup (React 19): rows that go away stop being observed and no
  // longer count as on screen (the observer does not report them again).
  const observe = useCallback((el: HTMLElement | null) => {
    const obs = io.current;
    if (!el || !obs) return undefined;
    obs.observe(el);
    const p = el.dataset.feedPath;
    return () => {
      obs.unobserve(el);
      if (p === undefined) return;
      setVisible((prev) => {
        if (!prev.has(p)) return prev;
        const next = new Set(prev);
        next.delete(p);
        return next;
      });
    };
  }, []);
  return { visible, observe };
}
