"use client";

import { createEmitter } from "../store/create-store.ts";
import { useStore } from "../store/use-store.ts";

// Saved UI prefs in localStorage. Every read and write is guarded: where storage is blocked or
// full, a pref reads as its default and a change still applies for this session. A pref is
// shared by every component that shows it (read once, then kept in memory).

export interface Pref<T> {
  get(): T;
  set(v: T): void;
  subscribe(l: () => void): () => void;
}

export function readItem(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** The value saved under `key` if it is one of `allowed`, else `fallback`. */
export function readChoice<T extends string>(key: string, allowed: readonly T[], fallback: T): T {
  const v = readItem(key);
  return (allowed as readonly string[]).includes(v ?? "") ? (v as T) : fallback;
}

/** Save `value` under `key`; null removes it. */
export function writeItem(key: string, value: string | null): void {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // storage full or blocked: the value still applies for this session
  }
}

/**
 * A pref saved under `key`. `parse` turns the saved string (null: none) into a value, so it
 * also supplies the default; `serialize` returns the string to save, or null to remove it.
 */
export function createPref<T>(key: string, parse: (raw: string | null) => T, serialize: (v: T) => string | null): Pref<T> {
  const changed = createEmitter();
  let value: { v: T } | null = null;
  return {
    get: () => (value ??= { v: parse(readItem(key)) }).v,
    set(v: T) {
      value = { v };
      writeItem(key, serialize(v));
      changed.emit();
    },
    subscribe: changed.subscribe,
  };
}

/** The pref's value; `serverValue` while rendering on the server and hydrating. */
export function usePref<T>(pref: Pref<T>, serverValue: T): T {
  return useStore(pref, serverValue);
}
