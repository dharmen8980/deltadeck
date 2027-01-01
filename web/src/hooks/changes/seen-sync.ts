"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { remapPath } from "@/lib/changes/change-rules";
import { IN_FLIGHT_MS } from "@/lib/changes/constants";
import { openChangeStore } from "@/lib/changes/seen-store";
import type { ChangeStore, SeenEvent, SeenRecord } from "@/lib/changes/seen-types";
import { refreshRootToken, rootToken } from "@/lib/roots/roots-api";

/**
 * The folder's seen records, kept in step with the server: loaded when the root opens, refreshed
 * by other tabs' `seen` events, reloaded on resync. `root` null: the feature is off.
 */
export function useSeenSync(root: string | null) {
  const storeRef = useRef<ChangeStore | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [ready, setReady] = useState(false);
  const [seen, setSeen] = useState<ReadonlyMap<string, SeenRecord>>(() => new Map());
  /** ChangeStore.since, as state (new files) */
  const [since, setSince] = useState<number | null>(null);
  const [clearCount, setClearCount] = useState(0);
  const seenRef = useRef(seen);
  useEffect(() => {
    seenRef.current = seen;
  }, [seen]);

  useEffect(() => {
    let cancelled = false;
    storeRef.current = null;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setEnabled(false);
    setReady(false);
    setSeen(new Map());
    setSince(null);
    if (!root) return; // no folder, or the server does not keep the history: feature off
    void openChangeStore(root, { token: rootToken, refreshToken: refreshRootToken }).then(async (store) => {
      if (cancelled || !store) return;
      const m = await store.loadSeen();
      if (cancelled) return;
      storeRef.current = store;
      setSeen(m);
      setSince(store.since);
      setEnabled(true);
      setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [root]);

  const applySeen = useCallback((recs: SeenRecord[]) => {
    if (!recs.length) return;
    setSeen((prev) => {
      const next = new Map(prev);
      for (const r of recs) next.set(r.path, r);
      return next;
    });
  }, []);

  const dropAll = useCallback((newSince: number | null) => {
    setSeen(new Map());
    // the history starts again: files there now are not new (unknown: everything changed so far counts)
    setSince(newSince);
    setClearCount((n) => n + 1);
  }, []);

  const dropPaths = useCallback((paths: string[]) => {
    setSeen((prev) => {
      if (!paths.some((p) => prev.has(p))) return prev;
      const next = new Map(prev);
      for (const p of paths) next.delete(p);
      return next;
    });
  }, []);

  // Other tabs and browsers on this server: refresh the records they wrote.
  const onSeenEvent = useCallback(
    (ev: SeenEvent) => {
      const store = storeRef.current;
      if (!store || ev.client === store.clientId) return;
      if (ev.cleared) return dropAll(typeof ev.since === "number" ? ev.since : Date.now());
      if (!Array.isArray(ev.paths) || !ev.paths.length) return;
      if (ev.forgotten) return dropPaths(ev.paths);
      void store.getSeen(ev.paths).then((recs) => {
        if (storeRef.current === store) applySeen(recs);
      });
    },
    [applySeen, dropAll, dropPaths],
  );

  const resync = useCallback(() => {
    const store = storeRef.current;
    if (!store) return;
    const started = Date.now();
    void store.loadSeen().then((m) => {
      if (storeRef.current !== store) return;
      // An empty history that had older records here: another tab cleared it while our
      // stream was down. Same as the `cleared` event, so the open file gets a new baseline too.
      if (!m.size && [...seenRef.current.values()].some((r) => r.viewedAt < started - IN_FLIGHT_MS)) return dropAll(store.since);
      setSince(store.since);
      setSeen((prev) => {
        const next = new Map(m);
        for (const [path, rec] of prev) {
          const srv = next.get(path);
          if (srv ? rec.viewedAt > srv.viewedAt : rec.viewedAt >= started - IN_FLIGHT_MS) next.set(path, rec);
        }
        return next;
      });
    });
  }, [dropAll]);

  /** A move (file or folder): the records follow. */
  const renameSeen = useCallback((from: string, to: string) => {
    setSeen((prev) => {
      let next: Map<string, SeenRecord> | null = null;
      for (const [path, rec] of prev) {
        const m = remapPath(path, from, to);
        if (m === null) continue;
        next ??= new Map(prev);
        next.delete(path);
        next.set(m, { ...rec, path: m });
      }
      return next ?? prev;
    });
  }, []);

  return { storeRef, enabled, ready, seen, since, clearCount, seenRef, applySeen, dropAll, dropPaths, onSeenEvent, resync, renameSeen };
}
