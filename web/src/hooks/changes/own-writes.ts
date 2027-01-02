"use client";

import { useCallback, useRef } from "react";
import { remapPath } from "@/lib/changes/change-rules";
import { MTIME_EPSILON_S, OWN_WRITE_TTL_MS } from "@/lib/changes/constants";

/**
 * The editor's own saves, so the change tracker can absorb them: `expect` notes a save of `path`
 * newer than `sinceMtime`, `consume` answers true once for that newer version, `rename` follows a move.
 */
export function useOwnWrites() {
  const ownWrites = useRef(new Map<string, { since: number; at: number }>());

  const expectOwnWrite = useCallback((path: string, sinceMtime: number) => {
    ownWrites.current.set(path, { since: sinceMtime, at: Date.now() });
  }, []);

  const consumeOwnWrite = useCallback((path: string, mtime: number) => {
    const w = ownWrites.current.get(path);
    if (!w) return false;
    if (Date.now() - w.at > OWN_WRITE_TTL_MS) {
      ownWrites.current.delete(path);
      return false;
    }
    if (mtime <= w.since + MTIME_EPSILON_S) return false;
    ownWrites.current.delete(path);
    return true;
  }, []);

  const renameOwnWrites = useCallback((from: string, to: string) => {
    for (const [path, w] of [...ownWrites.current]) {
      const m = remapPath(path, from, to);
      if (m === null) continue;
      ownWrites.current.delete(path);
      ownWrites.current.set(m, w);
    }
  }, []);

  return { expectOwnWrite, consumeOwnWrite, renameOwnWrites };
}
