// The code outlines of a few recent files, by path + mtime + size (+ a hash of the text).

import { LruCache } from "../files/cache/lru-cache.ts";
import { fnv1a36 } from "../util/hash.ts";
import type { OutlineSymbol } from "./common.ts";
import { OUTLINE_CACHE_MAX } from "./constants.ts";

const cache = new LruCache<string, OutlineSymbol[]>(OUTLINE_CACHE_MAX);

/** The text's hash catches a change that kept mtime and size. */
export function outlineCacheKey(path: string, mtime: number | null | undefined, size: number, text: string): string {
  return `${path}\u0000${mtime ?? ""}\u0000${size}\u0000${text.length}:${fnv1a36(text)}`;
}

export function cachedOutline(key: string): OutlineSymbol[] | undefined {
  return cache.get(key);
}

export function cacheOutline(key: string, symbols: OutlineSymbol[]): void {
  cache.set(key, symbols);
}
