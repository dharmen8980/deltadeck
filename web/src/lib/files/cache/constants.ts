// Limits of the open-file cache (files/file-cache.ts).

import { KIB } from "../../constants/units.ts";

/** Recently opened files kept, and the bytes they may hold together and each. */
export const FILE_CACHE_MAX_ENTRIES = 40;
export const FILE_CACHE_MAX_BYTES = 30_000_000;
export const FILE_CACHE_ENTRY_MAX_BYTES = 4_000_000;
/** Files whose metadata (/api/file) is kept. */
export const FILE_INFO_MAX = 200;
/** Above this a text is not prefetched (the code viewer shows larger files in pages anyway). */
export const PREFETCH_MAX_BYTES = 300 * KIB;
/** Prefetches running at once. */
export const PREFETCH_CONCURRENCY = 2;
/** What a table cell is counted as beyond its text, when weighing a cached table page. */
export const TABLE_CELL_OVERHEAD_BYTES = 8;
