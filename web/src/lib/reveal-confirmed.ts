// Protected (deny-list) files the user chose to see with "Show contents", for this
// session only: kept in memory, never saved. The header's Edit waits for it.

const confirmed = new Set<string>();
const listeners = new Set<() => void>();

export function confirmReveal(path: string) {
  confirmed.add(path);
  listeners.forEach((l) => l());
}

export function subscribeReveal(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

/** Whether the user clicked "Show contents" for this protected file; Edit waits for it. */
export function isRevealConfirmed(path: string): boolean {
  return confirmed.has(path);
}
