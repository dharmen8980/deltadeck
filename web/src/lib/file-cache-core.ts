// The pieces of the open-file cache (file-cache.ts) that need no browser or `@/` imports, so
// node --test can check them: a byte-bounded LRU of recently opened files, request sharing
// and a small prefetch queue.

/** The version of a file a cached value was read from: its mtime and size on the server. */
export interface Stamp {
  mtime: number;
  size: number;
}

/** Both come from the same stat on the server (st_mtime_ns / 1e9), so they compare exactly. */
export const sameStamp = (a: Stamp, b: Stamp) => a.mtime === b.mtime && a.size === b.size;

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

function abortError(): Error {
  const e = new Error("The operation was aborted.");
  e.name = "AbortError";
  return e;
}

interface Flight {
  promise: Promise<unknown>;
  ctrl: AbortController;
  users: number;
  detached: boolean;
}

/**
 * One request per key at a time: callers asking for the same thing while it loads share it.
 * Each caller can give up on its own (its `signal`); the request itself is aborted only when
 * every caller has.
 */
export class SharedRequests {
  private readonly flights = new Map<string, Flight>();

  has(key: string): boolean {
    return this.flights.has(key);
  }

  /**
   * Stops sharing the running requests whose key matches: their callers still get the answer,
   * later callers start a new request, and `current()` turns false for them (the file changed
   * while they ran, so their answer is not worth keeping).
   */
  detach(match: (key: string) => boolean): void {
    for (const [k, f] of this.flights) {
      if (!match(k)) continue;
      f.detached = true;
      this.flights.delete(k);
    }
  }

  run<T>(
    key: string,
    start: (signal: AbortSignal, current: () => boolean) => Promise<T>,
    signal?: AbortSignal,
  ): Promise<T> {
    if (signal?.aborted) return Promise.reject(abortError());
    let f = this.flights.get(key);
    if (!f) {
      const ctrl = new AbortController();
      const flight: Flight = { promise: Promise.resolve(), ctrl, users: 0, detached: false };
      flight.promise = start(ctrl.signal, () => !flight.detached);
      const done = () => {
        if (this.flights.get(key) === flight) this.flights.delete(key);
      };
      flight.promise.then(done, done);
      this.flights.set(key, flight);
      f = flight;
    }
    const flight = f;
    flight.users++;
    return new Promise<T>((resolve, reject) => {
      let settled = false;
      const leave = () => {
        settled = true;
        signal?.removeEventListener("abort", onAbort);
        flight.users--;
      };
      const onAbort = () => {
        if (settled) return;
        leave();
        if (flight.users <= 0 && (flight.detached || this.flights.get(key) === flight)) {
          if (!flight.detached) this.flights.delete(key);
          flight.ctrl.abort();
        }
        reject(abortError());
      };
      signal?.addEventListener("abort", onAbort, { once: true });
      flight.promise.then(
        (v) => {
          if (settled) return;
          leave();
          resolve(v as T);
        },
        (e: unknown) => {
          if (settled) return;
          leave();
          reject(e);
        },
      );
    });
  }
}

/**
 * Prefetches, newest first, at most `limit` at a time; older waiting ones beyond `maxWaiting`
 * are dropped. cancel() removes a waiting one or aborts a running one.
 */
export class PrefetchQueue {
  private readonly waiting: { key: string; run: (signal: AbortSignal) => Promise<unknown> }[] = [];
  private readonly running = new Map<string, AbortController>();
  private readonly limit: number;
  private readonly maxWaiting: number;

  constructor(limit = 2, maxWaiting = 6) {
    this.limit = limit;
    this.maxWaiting = maxWaiting;
  }

  get active(): number {
    return this.running.size;
  }

  get queued(): number {
    return this.waiting.length;
  }

  add(key: string, run: (signal: AbortSignal) => Promise<unknown>): void {
    if (this.running.has(key)) return;
    const i = this.waiting.findIndex((w) => w.key === key);
    if (i >= 0) this.waiting.splice(i, 1);
    this.waiting.push({ key, run });
    if (this.waiting.length > this.maxWaiting) this.waiting.shift();
    this.pump();
  }

  cancel(key: string): void {
    const i = this.waiting.findIndex((w) => w.key === key);
    if (i >= 0) this.waiting.splice(i, 1);
    this.running.get(key)?.abort();
  }

  private pump(): void {
    while (this.running.size < this.limit && this.waiting.length) {
      const { key, run } = this.waiting.pop()!;
      const ctrl = new AbortController();
      this.running.set(key, ctrl);
      const done = () => {
        if (this.running.get(key) === ctrl) this.running.delete(key);
        this.pump();
      };
      let p: Promise<unknown>;
      try {
        p = run(ctrl.signal);
      } catch {
        p = Promise.resolve();
      }
      p.then(done, done);
    }
  }
}
