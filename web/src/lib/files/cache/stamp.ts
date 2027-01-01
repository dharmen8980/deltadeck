// The version of a file a cached value was read from (files/file-cache.ts). No `@/` imports:
// unit tested with node --test.

/** The version of a file a cached value was read from: its mtime and size on the server. */
export interface Stamp {
  mtime: number;
  size: number;
}

/** Both come from the same stat on the server (st_mtime_ns / 1e9), so they compare exactly. */
export const sameStamp = (a: Stamp, b: Stamp) => a.mtime === b.mtime && a.size === b.size;

