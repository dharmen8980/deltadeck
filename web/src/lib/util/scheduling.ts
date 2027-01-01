// Waiting for the page: idle periods, painted frames, a turn for input between slices of work.
// Each works where the browser API is missing (node tests, a hidden window). No `@/` imports.

import { FRAME_MS } from "../constants/layout.ts";

/** afterPaint's idle callback runs at most this long after the request. */
const AFTER_PAINT_TIMEOUT_MS = 300;
/** afterNextPaint resolves after this long when no frame runs (a hidden window). */
const PAINT_FALLBACK_MS = 100;

type IdleGlobal = {
  requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number;
  cancelIdleCallback?: (id: number) => void;
};

/** Runs `fn` on the next idle period (at most `timeout` ms away), or after `fallbackMs` where
 * there is no requestIdleCallback; returns a cancel function. */
function onIdle(fn: () => void, timeout: number, fallbackMs: number): () => void {
  const g = globalThis as IdleGlobal;
  if (g.requestIdleCallback) {
    const id = g.requestIdleCallback(fn, { timeout });
    return () => g.cancelIdleCallback?.(id);
  }
  const id = setTimeout(fn, fallbackMs);
  return () => clearTimeout(id);
}

/** Runs `fn` once the page is idle (after the code is on screen); returns a cancel function. */
export function afterPaint(fn: () => void): () => void {
  return onIdle(fn, AFTER_PAINT_TIMEOUT_MS, FRAME_MS);
}

/** Resolves on the next idle period (at most `timeout` ms away), or after `fallbackMs` where
 * there is no requestIdleCallback. */
export function idle({ timeout, fallbackMs = 0 }: { timeout: number; fallbackMs?: number }): Promise<void> {
  return new Promise((resolve) => onIdle(() => resolve(), timeout, fallbackMs));
}

/** Resolves after the page has painted (or soon, where frames do not run: a hidden window). */
export function afterNextPaint(): Promise<void> {
  return new Promise((resolve) => {
    const t = setTimeout(resolve, PAINT_FALLBACK_MS);
    requestAnimationFrame(() =>
      setTimeout(() => {
        clearTimeout(t);
        resolve();
      }, 0),
    );
  });
}

/** Gives the page a turn (input, rendering) between slices of work. */
export function yieldToPage(): Promise<void> {
  const s = (globalThis as { scheduler?: { yield?: () => Promise<void> } }).scheduler;
  if (s?.yield) return s.yield();
  return new Promise((resolve) => {
    const ch = new MessageChannel();
    ch.port1.onmessage = () => resolve();
    ch.port2.postMessage(null);
  });
}

/** Resolves after `ms`. */
export const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

/** Resolves at the next animation frame. */
export const nextFrame = (): Promise<void> => new Promise((r) => requestAnimationFrame(() => r()));
