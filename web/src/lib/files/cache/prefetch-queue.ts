// The open-file cache's prefetch queue (files/file-cache.ts). No `@/` imports: unit tested with
// node --test.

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
