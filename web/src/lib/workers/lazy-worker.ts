// One module worker, started on first use and stopped once idle (the find and outline workers).
// Where workers are missing or the worker fails, `usable` turns false for good and callers do
// the work on this thread. The caller's `make` holds the `new Worker(new URL(...))` literal the
// bundler needs. No `@/` imports.

import { WORKER_IDLE_MS } from "./constants.ts";

export interface LazyWorkerOptions<Res> {
  /** creates the worker (may throw) */
  make: () => Worker;
  onMessage: (data: Res) => void;
  /** the worker failed (could not load, or crashed): it is gone and `usable` is false */
  onError: () => void;
  /** jobs are waiting: an idle stop waits for them */
  busy: () => boolean;
  /** the worker was stopped (it no longer holds what was sent to it) */
  onStop?: () => void;
  idleMs?: number;
}

export interface LazyWorker {
  /** the running worker, started if needed (null: no worker, work here); cancels an idle stop */
  get(): Worker | null;
  /** terminates the worker now (the next get() starts a new one) */
  stop(): void;
  /** stops the worker after the idle time, unless jobs came in meanwhile */
  stopWhenIdle(): void;
  readonly usable: boolean;
}

export function createLazyWorker<Res>(opts: LazyWorkerOptions<Res>): LazyWorker {
  const idleMs = opts.idleMs ?? WORKER_IDLE_MS;
  let worker: Worker | null = null;
  let usable = typeof Worker !== "undefined";
  let idleTimer: ReturnType<typeof setTimeout> | null = null;

  const cancelIdle = () => {
    if (idleTimer) clearTimeout(idleTimer);
    idleTimer = null;
  };
  const stop = () => {
    worker?.terminate();
    worker = null;
    opts.onStop?.();
  };

  return {
    get() {
      cancelIdle();
      if (worker || !usable) return worker;
      try {
        const w = opts.make();
        w.onmessage = (e: MessageEvent<Res>) => opts.onMessage(e.data);
        w.onerror = (e) => {
          e.preventDefault();
          usable = false;
          w.terminate();
          if (worker === w) stop();
          opts.onError();
        };
        worker = w;
        return w;
      } catch {
        usable = false;
        return null;
      }
    },
    stop,
    stopWhenIdle() {
      cancelIdle();
      if (opts.busy() || !worker) return;
      idleTimer = setTimeout(() => {
        idleTimer = null;
        if (!opts.busy()) stop();
      }, idleMs);
    },
    get usable() {
      return usable;
    },
  };
}
