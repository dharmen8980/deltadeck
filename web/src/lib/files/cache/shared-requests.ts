// Request sharing for the open-file cache (files/file-cache.ts). No `@/` imports: unit tested
// with node --test.

import { abortError } from "../../util/abort.ts";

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
