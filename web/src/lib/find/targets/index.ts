// Search targets: what the find bar runs a query on, made from a viewer's find source
// (registry.ts). Each keeps its matches, paints them as CSS highlights (dom.ts) and scrolls to
// the current one. Loaded with the bar, not with the viewers.

import type { DomSource, FindSource } from "../registry.ts";
import { CellsTarget } from "./cells-target.ts";
import { DomTarget } from "./dom-target.ts";
import { LinesTarget } from "./lines-target.ts";
import type { FindTarget } from "./shared.ts";

export type { FindMark, FindStatus, FindTarget } from "./shared.ts";

const cache = new WeakMap<FindSource, FindTarget>();

/** The target of a source (one per source); null for a source with nothing to search. */
export function targetFor(src: FindSource): FindTarget | null {
  if (src.kind === "none") return null;
  let t = cache.get(src);
  if (!t) {
    t = src.kind === "dom" ? new DomTarget(src) : src.kind === "lines" ? new LinesTarget(src) : new CellsTarget(src);
    cache.set(src, t);
  }
  return t;
}

/** The fallback for views that register nothing (folder listing, diff, blame): the main area's text. */
export function fallbackSource(root: () => HTMLElement | null): DomSource {
  return { kind: "dom", root };
}
