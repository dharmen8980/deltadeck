"use client";

import { useSyncExternalStore } from "react";
import { ROUTE_PARAM } from "../lib/constants/url-params.ts";
import { canGo, idxOf, popped, pushed, stateFor, type HistoryPos, type NavigationLike } from "../lib/history-index.ts";
import { viewerHref } from "../lib/files/paths.ts";
import { createEmitter } from "../lib/store/create-store.ts";

// URL state: "/?p=<path>&hl=<query>#<hash>". We drive window.history directly
// (Next's app router patches pushState/replaceState and stays in sync), which
// also lets us track the hash, something useSearchParams does not do.

export interface Route {
  path: string;
  hash: string;
  hl: string;
  /** text of the chosen search-match line, used to pick which occurrence to scroll to */
  hll: string;
}

const EMPTY: Route = { path: "", hash: "", hl: "", hll: "" };
const routeChanged = createEmitter();
let cacheKey = "";
let cacheValue: Route = EMPTY;

function decodeHash(h: string): string {
  const raw = h.startsWith("#") ? h.slice(1) : h;
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

function snapshot(): Route {
  const key = window.location.search + window.location.hash;
  if (key !== cacheKey) {
    const sp = new URLSearchParams(window.location.search);
    cacheKey = key;
    cacheValue = {
      path: sp.get(ROUTE_PARAM.path) ?? "",
      hl: sp.get(ROUTE_PARAM.highlight) ?? "",
      hll: sp.get(ROUTE_PARAM.highlightLine) ?? "",
      hash: decodeHash(window.location.hash),
    };
  }
  return cacheValue;
}

function emit() {
  routeChanged.emit();
}

// ---------- position in the history (header Back / Forward) ----------

let pos: HistoryPos = { idx: 0, max: 0 };

/** The current entry's state with our position added (Next's own fields are kept). */
function stamp(idx: number) {
  const cur: unknown = window.history.state;
  window.history.replaceState({ ...(typeof cur === "object" && cur ? cur : {}), ...stateFor(idx) }, "");
}

/** Take the position from the current entry; one the app did not push (a "#anchor" link) is a new one. */
function adoptEntry(isNew: boolean) {
  const idx = idxOf(window.history.state);
  if (idx !== null) pos = popped(pos, idx);
  else {
    if (isNew) pos = pushed(pos);
    stamp(pos.idx);
  }
}

function navigation(): NavigationLike | null {
  return (window as Window & { navigation?: NavigationLike }).navigation ?? null;
}

// ---------- navigation guard (unsaved edits) ----------

/**
 * Called before a navigation that changes the open path. Return true to let it
 * happen now; return false to block it and call `proceed` later (e.g. after a
 * "Save / Discard / Cancel" prompt).
 */
export type NavigationGuard = (proceed: () => void) => boolean;
let guard: NavigationGuard | null = null;
let skipPopGuard = false;
let lastHref = "";

export function setNavigationGuard(g: NavigationGuard | null): () => void {
  guard = g;
  return () => {
    if (guard === g) guard = null;
  };
}

function currentHref(): string {
  return window.location.pathname + window.location.search + window.location.hash;
}

function onPopState() {
  const from = pos.idx;
  const landed = idxOf(window.history.state);
  adoptEntry(true);
  // Forward (or a jump ahead) to an entry we stamped: how many entries it moved.
  const ahead = landed !== null && landed > from ? landed - from : 0;
  const prevPath = cacheValue.path;
  const prevHref = lastHref;
  const next = new URLSearchParams(window.location.search).get(ROUTE_PARAM.path) ?? "";
  if (guard && !skipPopGuard && next !== prevPath && prevHref) {
    let blocked = false;
    const allowed = guard(() => {
      if (!blocked) return;
      // Go to where the user was heading (the entry before the one we put back,
      // or for a blocked Forward the entry we stepped back from).
      skipPopGuard = true;
      window.history.go(ahead || -1);
    });
    if (!allowed && ahead) {
      // Step back to the current page while the user decides; pushing it here would
      // leave the declined entry behind it.
      blocked = true;
      skipPopGuard = true;
      window.history.go(-ahead);
      return;
    }
    if (!allowed) {
      // Put the current page back while the user decides.
      blocked = true;
      pos = pushed(pos);
      window.history.pushState(stateFor(pos.idx), "", prevHref);
      emit();
      return;
    }
  }
  skipPopGuard = false;
  lastHref = currentHref();
  emit();
}

function onHashChange() {
  lastHref = currentHref();
  emit();
}

/** Listen for route changes (what useRoute subscribes with); the first listener installs the window handlers. */
export function subscribeRoute(cb: () => void) {
  const unsubscribe = routeChanged.subscribe(cb);
  if (routeChanged.size === 1) {
    lastHref = currentHref();
    adoptEntry(false);
    window.addEventListener("popstate", onPopState);
    window.addEventListener("hashchange", onHashChange);
    (navigation() as EventTarget | null)?.addEventListener?.("currententrychange", emit);
  }
  return () => {
    unsubscribe();
    if (routeChanged.size === 0) {
      window.removeEventListener("popstate", onPopState);
      window.removeEventListener("hashchange", onHashChange);
      (navigation() as EventTarget | null)?.removeEventListener?.("currententrychange", emit);
    }
  };
}

export interface NavigateOptions {
  hash?: string;
  hl?: string;
  hll?: string;
  replace?: boolean;
  /** skip the unsaved-changes guard (used when following a rename of the open file) */
  force?: boolean;
}

export function navigate(path: string, opts: NavigateOptions = {}) {
  if (guard && !opts.force && path !== snapshot().path) {
    const g = guard;
    if (!g(() => navigate(path, { ...opts, force: true }))) return;
  }
  const extra: Record<string, string> = {};
  if (opts.hl) extra[ROUTE_PARAM.highlight] = opts.hl;
  if (opts.hl && opts.hll) extra[ROUTE_PARAM.highlightLine] = opts.hll;
  const href = viewerHref(path, opts.hash, extra);
  const current = window.location.pathname + window.location.search + window.location.hash;
  if (href === current) {
    emit();
    return;
  }
  if (opts.replace) window.history.replaceState(stateFor(pos.idx), "", href);
  else {
    pos = pushed(pos);
    window.history.pushState(stateFor(pos.idx), "", href);
  }
  lastHref = href;
  emit();
}

/** Change only the hash of the current URL (push by default). */
export function setHash(hash: string, replace = false) {
  const { path, hl, hll } = snapshot();
  navigate(path, { hash, hl: hl || undefined, hll: hll || undefined, replace });
}

export function useRoute(): Route & {
  navigate: typeof navigate;
  setHash: typeof setHash;
} {
  const route = useSyncExternalStore(subscribeRoute, snapshot, () => EMPTY);
  // navigate/setHash are module-level functions, so they are already stable.
  return { ...route, navigate, setHash };
}

const NAV_NONE = { back: false, forward: false };
let navCache = NAV_NONE;

function navSnapshot() {
  const c = canGo(pos, navigation());
  if (c.back !== navCache.back || c.forward !== navCache.forward) navCache = c;
  return navCache;
}

/** Whether the header's Back / Forward can go anywhere. */
export function useHistoryNav(): { back: boolean; forward: boolean } {
  return useSyncExternalStore(subscribeRoute, navSnapshot, () => NAV_NONE);
}

/** Back / Forward in the tab's history; leaving a file with unsaved edits asks first (onPopState). */
export function goBack() {
  window.history.back();
}

export function goForward() {
  window.history.forward();
}
