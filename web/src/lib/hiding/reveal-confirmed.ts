// Protected (deny-list) files the user chose to see with "Show contents", for this
// session only: kept in memory, never saved. The header's Edit waits for it.

import { createEmitter } from "../store/create-store.ts";

const confirmed = new Set<string>();
const changed = createEmitter();

export function confirmReveal(path: string) {
  confirmed.add(path);
  changed.emit();
}

export const subscribeReveal = changed.subscribe;

/** Whether the user clicked "Show contents" for this protected file; Edit waits for it. */
export function isRevealConfirmed(path: string): boolean {
  return confirmed.has(path);
}
