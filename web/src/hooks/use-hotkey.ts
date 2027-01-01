"use client";

import { useWindowEvent, type WindowEventOptions } from "@/hooks/use-window-event";

/** A keydown listener on window (see useWindowEvent: pass a stable `onKey`). `capture` runs it
 * before the target's own handlers. */
export function useHotkey(onKey: (e: KeyboardEvent) => void, options?: WindowEventOptions): void {
  useWindowEvent("keydown", onKey, options);
}
