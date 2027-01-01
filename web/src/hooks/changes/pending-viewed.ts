"use client";

import { useCallback, useEffect, useRef, type RefObject } from "react";
import { remapPath } from "@/lib/changes/change-rules";
import { ROOT_LENGTH_FALLBACK } from "@/lib/changes/constants";
import { needsDigest } from "@/lib/changes/seen-transport";
import type { ChangeStore, ViewedVersion } from "@/lib/changes/seen-types";
import { sha256HexOrNull } from "@/lib/util/digest";

/**
 * The version on screen, persisted when the user leaves it (flushPending, another file taking
 * over) and, kept pending, when the tab is hidden or closed.
 */
export function usePendingViewed(
  storeRef: RefObject<ChangeStore | null>,
  enabled: boolean,
  commit: (v: ViewedVersion) => void,
) {
  const pendingRef = useRef<ViewedVersion | null>(null);
  /** the last digest computed, reused while the same text stays on screen */
  const digestRef = useRef<{ text: string; hex: string } | null>(null);

  /**
   * Makes `v` the pending version. A text too big for a keepalive body gets its digest now,
   * because the unload handlers cannot wait for crypto.subtle (see ViewedVersion.textSha256).
   */
  const holdPending = useCallback(
    (v: ViewedVersion | null) => {
      const text = v?.text;
      if (!v || !needsDigest(text, v.path.length + (storeRef.current?.root.length ?? ROOT_LENGTH_FALLBACK))) {
        pendingRef.current = v;
        return;
      }
      const known = digestRef.current;
      if (known && known.text === text) {
        pendingRef.current = { ...v, textSha256: known.hex };
        return;
      }
      pendingRef.current = v;
      void sha256HexOrNull(text).then((hex) => {
        if (!hex) return;
        digestRef.current = { text, hex };
        const p = pendingRef.current;
        if (p && p.text === text) pendingRef.current = { ...p, textSha256: hex };
      });
    },
    [storeRef],
  );

  const setPending = useCallback(
    (v: ViewedVersion | null) => {
      const p = pendingRef.current;
      // Another file took over the screen before the route effect ran: that is a leave.
      if (p && v && p.path !== v.path) commit(p);
      holdPending(v);
    },
    [commit, holdPending],
  );

  const flushPending = useCallback(
    (keepPath: string) => {
      const p = pendingRef.current;
      if (!p || p.path === keepPath) return;
      pendingRef.current = null;
      commit(p);
    },
    [commit],
  );

  // Tab hidden or closed: persist what is on screen, but keep it pending so the
  // banner and highlights stay until the user actually leaves the file.
  useEffect(() => {
    if (!enabled) return;
    const persist = () => {
      const p = pendingRef.current;
      const store = storeRef.current;
      if (p && store) void store.commit(p, { keepalive: true });
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") persist();
    };
    window.addEventListener("pagehide", persist);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("pagehide", persist);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [enabled, storeRef]);

  /** The editor saved `v`: it replaces a pending version of the same file, and is seen at once. */
  const ownSave = useCallback(
    (v: ViewedVersion) => {
      if (pendingRef.current?.path === v.path) holdPending(v);
      commit(v);
    },
    [commit, holdPending],
  );

  /** A move: the pending version follows its file. */
  const renamePending = useCallback((from: string, to: string) => {
    const p = pendingRef.current;
    const np = p ? remapPath(p.path, from, to) : null;
    if (p && np !== null) pendingRef.current = { ...p, path: np };
  }, []);

  return { setPending, flushPending, ownSave, renamePending };
}
