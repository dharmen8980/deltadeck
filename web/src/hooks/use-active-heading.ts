"use client";

import { useEffect, useState } from "react";
import type { TocHeading } from "@/lib/outline/toc";

/** The band of the view that counts as "reading": below the sticky header, the top 40%. */
const READING_BAND_MARGIN = "-64px 0px -60% 0px";

/** The id of the topmost heading in the reading band (the last one seen stays when none is). */
export function useActiveHeading(headings: TocHeading[]): string | null {
  const [active, setActive] = useState<string | null>(null);
  useEffect(() => {
    if (!headings.length) return;
    const els = headings
      .map((h) => document.getElementById(h.id))
      .filter((e): e is HTMLElement => Boolean(e));
    const visible = new Map<string, number>();
    const obs = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) visible.set(e.target.id, e.boundingClientRect.top);
          else visible.delete(e.target.id);
        }
        if (visible.size) {
          const top = [...visible.entries()].sort((a, b) => a[1] - b[1])[0][0];
          setActive(top);
        }
      },
      { rootMargin: READING_BAND_MARGIN },
    );
    els.forEach((e) => obs.observe(e));
    return () => obs.disconnect();
  }, [headings]);
  return active;
}
