// The sidebar's expanded folders (pure, no "@/" imports: unit tested with node --test).
import { remapPath } from "../changes/change-rules.ts";

/** A new set with `paths` added. */
export function withExpanded(prev: ReadonlySet<string>, paths: Iterable<string>): Set<string> {
  return new Set([...prev, ...paths]);
}

/** true when one of `paths` is not expanded yet. */
export function missingAny(expanded: ReadonlySet<string>, paths: readonly string[]): boolean {
  return paths.some((p) => !expanded.has(p));
}

/** A new set with `path` opened or closed. */
export function toggledExpanded(prev: ReadonlySet<string>, path: string, open: boolean): Set<string> {
  const next = new Set(prev);
  if (open) next.add(path);
  else next.delete(path);
  return next;
}

/** After a move: every expanded path under `from` now under `to`. Returns `prev` when none moved. */
export function remappedExpanded<S extends ReadonlySet<string>>(prev: S, from: string, to: string): S | Set<string> {
  let changed = false;
  const next = new Set<string>();
  for (const p of prev) {
    const m = remapPath(p, from, to);
    if (m !== null) changed = true;
    next.add(m ?? p);
  }
  return changed ? next : prev;
}
