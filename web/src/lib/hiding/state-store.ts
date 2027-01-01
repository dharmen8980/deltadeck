// The latest hidden-file settings for the open folder: set from responses and from the SSE "hiding" event.

import type { HidingState } from "@/lib/api";
import { createStore } from "@/lib/store/create-store";
import { useStore } from "@/lib/store/use-store";

const current = createStore<HidingState | null>(null);

/** Keeps the newest state: an update's response can arrive after the SSE event of a later update
 * (from another tab), so an older `version` of the same folder is dropped. `force` (a fresh GET)
 * always wins: a restarted server counts versions from 0 again. null resets (folder switch). */
export function setHidingState(state: HidingState | null, force = false) {
  const cur = current.get();
  if (state && cur && !force && state.root === cur.root && state.version < cur.version) return;
  current.set(state);
}

export function useHiding(): HidingState | null {
  return useStore(current, null);
}
