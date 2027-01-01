"use client";

import { useEffect } from "react";

export interface WindowEventOptions {
  capture?: boolean;
  passive?: boolean;
  /** false: not listening (default true) */
  enabled?: boolean;
}

/**
 * Listens for `type` on window while mounted and `enabled`. A new `listener` re-subscribes (as an
 * effect with the listener's dependencies would, moving it to the end of window's listeners):
 * pass a stable one (useCallback) so the order among window listeners stays put.
 */
export function useWindowEvent<K extends keyof WindowEventMap>(
  type: K,
  listener: (e: WindowEventMap[K]) => void,
  options?: WindowEventOptions,
): void;
export function useWindowEvent(type: string, listener: (e: Event) => void, options?: WindowEventOptions): void;
export function useWindowEvent(type: string, listener: (e: Event) => void, options: WindowEventOptions = {}): void {
  const { capture = false, passive, enabled = true } = options;
  useEffect(() => {
    if (!enabled) return;
    const opts = passive === undefined ? capture : { capture, passive };
    window.addEventListener(type, listener, opts);
    return () => window.removeEventListener(type, listener, opts);
  }, [type, listener, capture, passive, enabled]);
}
