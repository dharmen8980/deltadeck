// Hides in flight, left out of the sidebar at once: the server answers quickly but the tree only
// drops the paths with the following "change" event (a moment later for a big folder). An entry
// goes when the tree no longer lists it (pruneOptimistic), when it is shown again, when its update
// fails, or OPTIMISTIC_MAX_MS after the update answered (the server changed nothing, say).

import type { HidingUpdateResult } from "@/lib/api";
import { OPTIMISTIC_MAX_MS } from "@/lib/hiding/constants";
import { createStore } from "@/lib/store/create-store";
import { useStore } from "@/lib/store/use-store";

export interface OptimisticHidden {
  paths: ReadonlySet<string>;
}

const NONE: OptimisticHidden = { paths: new Set() };
const optimisticStore = createStore<OptimisticHidden>(NONE);
/** per path: the newest hide's token; a stale timer or failure leaves newer hides alone */
const tokens = new Map<string, number>();
let nextToken = 0;

function setOptimistic(next: OptimisticHidden) {
  optimisticStore.set(next.paths.size ? next : NONE);
}

export function optimisticHide(paths: string[]): { token: number; keys: string[] } {
  const token = ++nextToken;
  for (const k of paths) tokens.set(k, token);
  setOptimistic({ paths: new Set([...optimisticStore.get().paths, ...paths]) });
  return { token, keys: paths };
}

/** Drops these optimistic hides (only the ones still owned by `token`, if given). */
export function unhideOptimistic(paths: string[], token?: number) {
  const keys = paths.filter((k) => tokens.has(k) && (token === undefined || tokens.get(k) === token));
  if (!keys.length) return;
  for (const k of keys) tokens.delete(k);
  const drop = new Set(keys);
  setOptimistic({ paths: new Set([...optimisticStore.get().paths].filter((p) => !drop.has(p))) });
}

export function settleOptimistic(t: { token: number; keys: string[] }, p: Promise<HidingUpdateResult>): Promise<HidingUpdateResult> {
  const drop = () => unhideOptimistic(t.keys, t.token);
  return p.then(
    (res) => {
      setTimeout(drop, OPTIMISTIC_MAX_MS);
      return res;
    },
    (e: unknown) => {
      drop();
      throw e;
    },
  );
}

/** A tree arrived: optimistic hides it no longer lists are done (the server applied them). */
export function pruneOptimistic(tree: { files: { path: string }[]; dirs: string[] }) {
  const optimistic = optimisticStore.get();
  if (optimistic === NONE) return;
  const listed = new Set(tree.dirs);
  for (const f of tree.files) listed.add(f.path);
  const done = [...optimistic.paths].filter((p) => !listed.has(p));
  if (done.length) unhideOptimistic(done);
}

/** Folder switch: nothing in flight applies any more. */
export function clearOptimistic() {
  tokens.clear();
  setOptimistic(NONE);
}

export function useOptimisticHidden(): OptimisticHidden {
  return useStore(optimisticStore, NONE);
}
