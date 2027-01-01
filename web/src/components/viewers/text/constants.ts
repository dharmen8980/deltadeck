// The chunked text view's loading sizes (text-viewer.tsx, use-text-segments.ts).

import { KIB, MIB } from "@/lib/constants/units";
import { MAX_CHUNK } from "@/lib/markdown/text-segments";

/** What one "Load … below / above" button fetches. */
export const CHUNK = 256 * KIB;
/** Changes in unloaded lines: the chunks around this many are loaded right away (the rest on request). */
export const AUTO_CHANGE_LOADS = 4;
/** Find in a file not all loaded reads this much of it (the bar says so when there is more). */
export const FIND_TEXT_MAX = 32 * MIB;
/** A reload never re-fetches more than this of the ranges the reader had loaded. */
export const RELOAD_REFETCH_MAX = 16 * MAX_CHUNK;
/** Changed lines listed in a gap's "load" button title before "…". */
export const GAP_TITLE_LINES = 5;
