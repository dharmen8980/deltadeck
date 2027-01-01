"use client";

import { useSyncExternalStore } from "react";
import type { Store } from "./create-store.ts";

/** The store's value; `serverValue` while rendering on the server and hydrating. */
export function useStore<T>(store: Pick<Store<T>, "get" | "subscribe">, serverValue: T): T {
  return useSyncExternalStore(store.subscribe, store.get, () => serverValue);
}
