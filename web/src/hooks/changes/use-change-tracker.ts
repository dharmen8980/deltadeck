"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { TreeResponse } from "@/lib/api";
import { isChangedSince, isNewSince } from "@/lib/changes/change-rules";
import type { SeenEvent, SeenRecord, Snapshot, ViewedVersion } from "@/lib/changes/seen-types";
import { useOwnWrites } from "./own-writes";
import { usePendingViewed } from "./pending-viewed";
import { useSeenSync } from "./seen-sync";

export interface ChangeTracker {
  /** the store opened (the server keeps the history for this folder) */
  enabled: boolean;
  /** the seen map is loaded (no badges before that, so nothing flashes) */
  ready: boolean;
  seen: ReadonlyMap<string, SeenRecord>;
  /**
   * tree files with a seen record whose mtime/size differ, and new files: never viewed and
   * modified after the folder's history started (ChangeStore.since)
   */
  changed: ReadonlySet<string>;
  /** bumped when the whole history was cleared (here or in another tab): open files start over */
  clearCount: number;
  /** see ChangeStore.getSnapshot; with `throwOnError` and no store yet it rejects too */
  getSnapshot(path: string, opts?: { throwOnError?: boolean }): Promise<Snapshot | null>;
  /** persist now (Mark as seen / own write); updates `seen` */
  commit(v: ViewedVersion): void;
  /** the version on screen; persisted when the user leaves it */
  setPending(v: ViewedVersion | null): void;
  /** persist + clear the pending version unless it is `keepPath` (route changes) */
  flushPending(keepPath: string): void;
  /** seen := current tree mtime/size for every changed file (snapshots kept) */
  markAllSeen(): void;
  /**
   * The same for some of the changed files (others are ignored). Returns what they had before
   * (`record` null for a new file), for an undo with restoreSeen.
   */
  markSeen(paths: Iterable<string>): PreviousSeen[];
  /** put back what markSeen returned (Undo): new files count as never viewed again */
  restoreSeen(prev: PreviousSeen[]): void;
  /** bumped by markSeen / markAllSeen with the paths marked (the open file drops its banner) */
  marked: { seq: number; paths: ReadonlySet<string> };
  /** forget the folder's whole history (every record and snapshot); false if it failed */
  clearHistory(): Promise<boolean>;
  /** remaps seen state, the pending version and the store (file or folder) */
  rename(from: string, to: string): void;
  /**
   * The editor saved `v`: it is seen at once, and it replaces a pending version of
   * the same file (the viewer is unmounted while editing, so that one is stale).
   */
  ownSave(v: ViewedVersion): void;
  /** the editor saved (or may have saved) `path`: absorb its next newer version */
  expectOwnWrite(path: string, sinceMtime: number): void;
  /** true (once) when `mtime` is the user's own save of `path` */
  consumeOwnWrite(path: string, mtime: number): boolean;
  /** a `seen` event from the live-update stream (another tab or browser wrote these records) */
  onSeenEvent(ev: SeenEvent): void;
  /** reload the records (the live-update stream reconnected: events may have been missed) */
  resync(): void;
}

/** The root-level tracker; null when the feature is off (no history on the server, no root). */
export const ChangesContext = createContext<ChangeTracker | null>(null);
export const useChanges = () => useContext(ChangesContext);

/** A file's seen record before a Mark as seen; null: it had none (a new file). */
export interface PreviousSeen {
  path: string;
  record: SeenRecord | null;
}

const EMPTY_SET: ReadonlySet<string> = new Set();

/**
 * Root-level state of "Changed since you last looked". The history is kept by the
 * server in its data dir (lib/changes/seen-store.ts, /api/seen*), namespaced by the root's
 * full path, and shared by every tab and browser on that server (SSE `seen` events).
 * `rootPath` is null when the feature is off (no folder, or the server does not keep it).
 * The records live in useSeenSync, the version on screen in usePendingViewed, the editor's
 * own saves in useOwnWrites.
 */
export function useChangeTracker(rootPath: string | null | undefined, tree: TreeResponse | null): ChangeTracker {
  const root = rootPath ?? null;
  const { storeRef, enabled, ready, seen, since, clearCount, seenRef, applySeen, dropAll, dropPaths, onSeenEvent, resync, renameSeen } =
    useSeenSync(root);
  const [marked, setMarked] = useState<{ seq: number; paths: ReadonlySet<string> }>(() => ({ seq: 0, paths: EMPTY_SET }));
  const { expectOwnWrite, consumeOwnWrite, renameOwnWrites } = useOwnWrites();

  const commit = useCallback(
    (v: ViewedVersion) => {
      const store = storeRef.current;
      if (!store) return;
      // Optimistic: badges update at once, the write follows.
      applySeen([{ root: store.root, path: v.path, mtime: v.mtime, size: v.size, viewedAt: Date.now() }]);
      void store.commit(v);
    },
    [storeRef, applySeen],
  );
  const { setPending, flushPending, ownSave, renamePending } = usePendingViewed(storeRef, enabled, commit);

  const changed = useMemo<ReadonlySet<string>>(() => {
    if (!ready || !tree || (!seen.size && since === null)) return EMPTY_SET;
    const out = new Set<string>();
    for (const f of tree.files) {
      const rec = seen.get(f.path);
      if (rec ? isChangedSince(f, rec) : isNewSince(f, since)) out.add(f.path);
    }
    return out;
  }, [ready, tree, seen, since]);

  const latest = useRef({ tree, changed });
  useEffect(() => {
    latest.current = { tree, changed };
  });

  const markSeen = useCallback(
    (paths: Iterable<string>) => {
      const store = storeRef.current;
      const { tree: t, changed: c } = latest.current;
      if (!store || !t || !c.size) return [];
      const want = new Set(paths);
      const entries = t.files
        .filter((f) => c.has(f.path) && want.has(f.path))
        .map((f) => ({ path: f.path, mtime: f.mtime, size: f.size }));
      if (!entries.length) return [];
      const prev = entries.map((e) => ({ path: e.path, record: seenRef.current.get(e.path) ?? null }));
      const now = Date.now();
      applySeen(entries.map((e) => ({ root: store.root, ...e, viewedAt: now })));
      setMarked((m) => ({ seq: m.seq + 1, paths: new Set(entries.map((e) => e.path)) }));
      void store.markSeen(entries);
      return prev;
    },
    [storeRef, seenRef, applySeen],
  );

  const markAllSeen = useCallback(() => void markSeen(latest.current.changed), [markSeen]);

  const restoreSeen = useCallback(
    (prev: PreviousSeen[]) => {
      const store = storeRef.current;
      if (!store || !prev.length) return;
      const entries = prev.flatMap(({ record: r }) => (r ? [{ path: r.path, mtime: r.mtime, size: r.size }] : []));
      const fresh = prev.flatMap((p) => (p.record ? [] : [p.path]));
      applySeen(entries.map((e) => ({ root: store.root, ...e, viewedAt: Date.now() })));
      dropPaths(fresh);
      void store.markSeen(entries);
      void store.forget(fresh);
    },
    [storeRef, applySeen, dropPaths],
  );

  const clearHistory = useCallback(async () => {
    const store = storeRef.current;
    if (!store || !(await store.clear())) return false;
    // Only once the server has answered, so the open file's fresh record lands after the clear.
    if (storeRef.current === store) dropAll(store.since);
    return true;
  }, [storeRef, dropAll]);

  const rename = useCallback(
    (from: string, to: string) => {
      if (!from || from === to) return;
      renamePending(from, to);
      renameOwnWrites(from, to);
      renameSeen(from, to);
      void storeRef.current?.rename(from, to);
    },
    [storeRef, renamePending, renameOwnWrites, renameSeen],
  );

  const getSnapshot = useCallback(
    (path: string, opts?: { throwOnError?: boolean }) => {
      const store = storeRef.current;
      if (store) return store.getSnapshot(path, opts);
      return opts?.throwOnError ? Promise.reject(new Error("changes: no store")) : Promise.resolve(null);
    },
    [storeRef],
  );

  return useMemo<ChangeTracker>(
    () => ({
      enabled,
      ready,
      seen,
      changed,
      clearCount,
      getSnapshot,
      commit,
      setPending,
      flushPending,
      markAllSeen,
      markSeen,
      restoreSeen,
      marked,
      clearHistory,
      rename,
      ownSave,
      expectOwnWrite,
      consumeOwnWrite,
      onSeenEvent,
      resync,
    }),
    [
      enabled,
      ready,
      seen,
      changed,
      clearCount,
      getSnapshot,
      commit,
      setPending,
      flushPending,
      markAllSeen,
      markSeen,
      restoreSeen,
      marked,
      clearHistory,
      rename,
      ownSave,
      expectOwnWrite,
      consumeOwnWrite,
      onSeenEvent,
      resync,
    ],
  );
}
