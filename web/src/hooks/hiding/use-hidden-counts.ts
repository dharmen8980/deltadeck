"use client";

// File counts below the listed hidden folders (/api/hiding/count): lazy, bounded, cached for the
// dialog's life; a count the server ran out of time for (null) is asked again a few times.

import { useCallback, useEffect, useRef, useState } from "react";
import type { HiddenCount } from "@/lib/api";
import { getCounts } from "@/lib/hiding/api";
import { COUNT_RETRY_MS, COUNT_TRIES } from "@/lib/hiding/constants";

export function useHiddenCounts(root: string, paths: string[]) {
  const [counts, setCounts] = useState<Map<string, HiddenCount>>(() => new Map());
  const cache = useRef(new Map<string, HiddenCount | "none">());
  const [epoch, setEpoch] = useState(0);
  const key = paths.join("\n");

  useEffect(() => {
    const known = cache.current;
    let need = key ? key.split("\n").filter((p) => !known.has(p)) : [];
    if (!need.length) return;
    const ctrl = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let tries = 0;
    const step = () => {
      getCounts(root, need, ctrl.signal).then(
        (res) => {
          const again: string[] = [];
          for (const p of need) {
            const c = res[p];
            if (c === null) again.push(p);
            else known.set(p, c ?? "none"); // left out: missing or refused
          }
          const shown = new Map<string, HiddenCount>();
          for (const [p, c] of known) if (c !== "none") shown.set(p, c);
          setCounts(shown);
          need = again;
          if (need.length && ++tries < COUNT_TRIES) timer = setTimeout(step, COUNT_RETRY_MS);
        },
        () => undefined, // counts are a nicety: leave them blank
      );
    };
    step();
    return () => {
      ctrl.abort();
      if (timer) clearTimeout(timer);
    };
  }, [root, key, epoch]);

  /** Something else changed the folder: forget every count and ask again. */
  const reset = useCallback(() => {
    cache.current = new Map();
    setCounts(new Map());
    setEpoch((n) => n + 1);
  }, []);

  return { counts, reset };
}
