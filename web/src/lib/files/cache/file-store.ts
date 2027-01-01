// The byte-bounded LRU of recently opened files behind the open-file cache (files/file-cache.ts).
// No `@/` imports: unit tested with node --test.

import { sameStamp, type Stamp } from "./stamp.ts";

interface Slot {
  stamp: Stamp;
  value: unknown;
  bytes: number;
}

/**
 * Values read from recently opened files, by path, then by what was read ("content", "docx",
 * "csv:0", ...), each stamped with the file version it came from. Least recently used paths go
 * first beyond `maxPaths` or `maxBytes` (then the oldest values of the path being written); a
 * value over `maxItemBytes` is not kept.
 */
export class FileStore {
  private readonly paths = new Map<string, Map<string, Slot>>();
  private total = 0;
  private readonly maxPaths: number;
  private readonly maxBytes: number;
  private readonly maxItemBytes: number;

  constructor(maxPaths: number, maxBytes: number, maxItemBytes = maxBytes) {
    this.maxPaths = maxPaths;
    this.maxBytes = maxBytes;
    this.maxItemBytes = maxItemBytes;
  }

  get bytes(): number {
    return this.total;
  }

  get size(): number {
    return this.paths.size;
  }

  /** The value read as `what` from exactly version `stamp` of `path` (the path becomes the most recently used). */
  get<V>(path: string, what: string, stamp: Stamp): V | undefined {
    const slots = this.paths.get(path);
    const slot = slots?.get(what);
    if (!slots || !slot) return undefined;
    if (!sameStamp(slot.stamp, stamp)) return undefined;
    this.paths.delete(path);
    this.paths.set(path, slots);
    return slot.value as V;
  }

  /** Keeps `value`; values of another version of the file are dropped (they are out of date either way). */
  put(path: string, what: string, stamp: Stamp, value: unknown, bytes: number): void {
    let slots = this.paths.get(path);
    if (slots) {
      this.paths.delete(path);
      for (const [w, s] of slots) {
        if (w === what || !sameStamp(s.stamp, stamp)) {
          slots.delete(w);
          this.total -= s.bytes;
        }
      }
    }
    if (bytes > this.maxItemBytes) {
      if (slots?.size) this.paths.set(path, slots);
      return;
    }
    slots ??= new Map();
    slots.set(what, { stamp, value, bytes });
    this.total += bytes;
    this.paths.set(path, slots);
    for (const [p, s] of this.paths) {
      if (this.paths.size <= this.maxPaths && this.total <= this.maxBytes) break;
      if (p === path) continue;
      this.drop(p, s);
    }
    // still over: the oldest other values of this path go (pages of one large table share a stamp)
    for (const [w, s] of slots) {
      if (this.total <= this.maxBytes) break;
      if (w === what) continue;
      slots.delete(w);
      this.total -= s.bytes;
    }
  }

  /** Forgets what was read from other versions of `path` than `stamp`. */
  keepOnly(path: string, stamp: Stamp): void {
    const slots = this.paths.get(path);
    if (!slots) return;
    for (const [w, s] of slots) {
      if (sameStamp(s.stamp, stamp)) continue;
      slots.delete(w);
      this.total -= s.bytes;
    }
    if (!slots.size) this.paths.delete(path);
  }

  /** Forgets `path` (and everything below it, for a folder). */
  forget(path: string): void {
    const below = `${path}/`;
    for (const [p, s] of this.paths) if (p === path || p.startsWith(below)) this.drop(p, s);
  }

  clear(): void {
    this.paths.clear();
    this.total = 0;
  }

  private drop(path: string, slots: Map<string, Slot>): void {
    this.paths.delete(path);
    for (const s of slots.values()) this.total -= s.bytes;
  }
}
