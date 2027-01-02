"use client";

// The Hidden files dialog's data: the folder's hiding settings (GET /api/hiding, fetched on open,
// then followed through the shared store) and the listing (GET /api/hiding/items), refetched after
// changes (debounced).

import { useCallback, useEffect, useRef, useState } from "react";
import { errorMessage, noteHidden, type HiddenItems, type HidingState } from "@/lib/api";
import { getHiding, getItems } from "@/lib/hiding/api";
import { RELOAD_DEBOUNCE_MS } from "@/lib/hiding/constants";
import { setHidingState, useHiding } from "@/lib/hiding/state-store";

/** A counter bumped RELOAD_DEBOUNCE_MS after the last schedule() call. */
export function useDebouncedReload() {
  const [reload, setReload] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const schedule = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setReload((n) => n + 1), RELOAD_DEBOUNCE_MS);
  }, []);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  return { reload, schedule, now: () => setReload((n) => n + 1) };
}

/** `reload`: refetch the listing when it changes. */
export function useHidingItems(root: string, reload: number) {
  const shared = useHiding();
  const [fetched, setFetched] = useState<HidingState | null>(null);
  const [stateError, setStateError] = useState<string | null>(null);
  const [stateReload, setStateReload] = useState(0);
  // the shared store follows other tabs (SSE); a fresh GET on open covers a store not loaded yet
  const state = shared && shared.root === root ? shared : fetched;
  const [items, setItems] = useState<HiddenItems | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    const ctrl = new AbortController();
    getHiding(root, ctrl.signal).then(
      (s) => {
        setFetched(s);
        setStateError(null);
        setHidingState(s, true);
      },
      (e: unknown) => {
        if ((e as Error).name !== "AbortError") setStateError(errorMessage(e));
      },
    );
    return () => ctrl.abort();
  }, [root, stateReload]);

  useEffect(() => {
    const ctrl = new AbortController();
    getItems(root, ctrl.signal).then(
      (res) => {
        setItems(res);
        setLoadError(null);
        noteHidden(res.rows.map((r) => ({ path: r.path, dir: r.dir, reason: r.group === "deny" ? "deny" : "ignore" })));
      },
      (e: unknown) => {
        if ((e as Error).name !== "AbortError") setLoadError(errorMessage(e));
      },
    );
    return () => ctrl.abort();
  }, [root, reload]);

  return {
    state,
    stateError,
    retryState: () => setStateReload((n) => n + 1),
    items,
    loadError,
    clearLoadError: () => setLoadError(null),
  };
}
