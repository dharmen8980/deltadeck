// Code outline: which files get one, and where it is computed (worker-client.ts), cached
// (cache.ts) and flattened for the panel (flat.ts). The per-language extractors (and their Lezer
// parsers) are only fetched by dynamic import() when a file of that language is opened; this
// module itself stays tiny because the code viewer imports it.

import { languageFor } from "../highlight/languages.ts";
import type { OutlineTarget } from "./run.ts";

export type { OutlineSymbol, SymbolKind } from "./common.ts";
export type { OutlineLang, OutlineTarget } from "./run.ts";
export { OUTLINE_MAX_BYTES } from "./constants.ts";
export { computeOutline } from "./worker-client.ts";
export { cachedOutline, cacheOutline, outlineCacheKey } from "./cache.ts";
export { activeSymbol, byLine, flattenOutline, type FlatSymbol } from "./flat.ts";

export function outlineTargetFor(ext: string): OutlineTarget | null {
  return languageFor(ext)?.outline ?? null;
}
