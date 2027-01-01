// Client for the folder switcher (/api/roots*); its token also guards /api/seen*. Relative same-origin URLs only.
// Mutations carry the per-launch X-Root-Token and a JSON body. A browser can
// never name an arbitrary path: switch only accepts folders already in the
// server's recent list; new folders only come in via the native dialog.

import { api } from "@/lib/api";
import { fetchOrThrow, GATED_FETCH_INIT, responseError } from "@/lib/api/http";
import { API_ROUTES, CONTENT_TYPE_JSON, HEADERS } from "@/lib/api/routes";
import { withTokenRetry } from "@/lib/api/token-retry";

export interface RootsInfo {
  current: string | null;
  recent: string[];
  picker_available: boolean;
  switch_enabled: boolean;
}

export type PickResult = { cancelled: true } | { cancelled: false; current: string };

let token = "";

/** Set the roots token (from /api/config). It belongs to the server launch, not to a root. */
export function configureRootsClient(t: string | undefined) {
  if (t) token = t;
}

/** The current roots token (also guards the changes history, /api/seen*). */
export function rootToken(): string {
  return token;
}

/** Re-read the token from /api/config (the server may have restarted); null if there is none. */
export async function refreshRootToken(): Promise<string | null> {
  const fresh = await api.config().then((c) => c.root_token ?? null, () => null);
  if (fresh) token = fresh;
  return fresh;
}

function send(method: string, url: string, json?: unknown, signal?: AbortSignal): Promise<Response> {
  const headers: Record<string, string> = {};
  let body: BodyInit | undefined;
  if (method !== "GET") {
    headers[HEADERS.rootToken] = token;
    headers[HEADERS.contentType] = CONTENT_TYPE_JSON;
    body = JSON.stringify(json ?? {});
  }
  return fetch(url, { method, headers, body, signal, ...GATED_FETCH_INIT });
}

/** A request through the roots gate (X-Root-Token, JSON body; one retry with a fresh token on 403). Also used by hiding-api. */
export async function request<T>(method: string, url: string, json?: unknown, signal?: AbortSignal): Promise<T> {
  // The server may have restarted with a new token: re-read it once and retry (reads never carry it).
  const res = await fetchOrThrow(() =>
    withTokenRetry(() => send(method, url, json, signal), {
      current: () => token,
      refresh: method !== "GET" ? refreshRootToken : null,
      use: (fresh) => void (token = fresh),
    }),
  );
  if (!res.ok) throw await responseError(res);
  return (await res.json()) as T;
}

export const rootsApi = {
  get: (signal?: AbortSignal) => request<RootsInfo>("GET", API_ROUTES.roots.base, undefined, signal),
  /** Opens the native folder dialog on this machine; resolves when the user chooses or cancels. */
  pick: () => request<PickResult>("POST", API_ROUTES.roots.pick, {}),
  switch: (path: string) => request<{ current?: string }>("POST", API_ROUTES.roots.switch, { path }),
  forget: (path: string) => request<unknown>("POST", API_ROUTES.roots.forget, { path }),
};
