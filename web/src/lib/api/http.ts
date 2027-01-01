// What the API clients (files-api.ts, edit/edit-api.ts, roots/roots-api.ts, changes/seen-transport.ts)
// share: the error type, the fetch options, turning a network failure into an ApiError, reading an
// error's detail and showing any error. Each client keeps its own differences (files-api rewrites
// 403/404, edit answers {} for non-JSON, the seen store swallows errors). No `@/` imports: reached
// from tested modules.

import { HTTP } from "../constants/http-status.ts";
import { API_MESSAGES } from "./messages.ts";

export class ApiError extends Error {
  status: number;
  body: unknown;
  constructor(status: number, message: string, body: unknown) {
    super(message);
    this.status = status;
    this.body = body;
  }
}

export const isAbortError = (e: unknown): boolean => (e as Error | null)?.name === "AbortError";

/** Every API request: never cached, same-origin cookies only. */
export const FETCH_INIT = { cache: "no-store", credentials: "same-origin" } as const satisfies RequestInit;
/** Requests through a token gate also refuse redirects. */
export const GATED_FETCH_INIT = { ...FETCH_INIT, redirect: "error" } as const satisfies RequestInit;

/** Runs `doFetch`; a network failure becomes ApiError(0, `unreachable`), an abort is rethrown as is. */
export async function fetchOrThrow(doFetch: () => Promise<Response>, unreachable: string = API_MESSAGES.unreachable): Promise<Response> {
  try {
    return await doFetch();
  } catch (e) {
    if (isAbortError(e)) throw e;
    throw new ApiError(HTTP.NO_RESPONSE, unreachable, null);
  }
}

/** The response's JSON body, or null when it is not JSON. */
export async function readJsonBody(res: Response): Promise<unknown> {
  try {
    return await res.json();
  } catch {
    return null;
  }
}

/** The server's `detail` (a string, or FastAPI's list of validation errors) as one message. */
export function detailMessage(status: number, body: unknown, fallback: string): string {
  const detail = (body as { detail?: unknown } | null)?.detail;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    const parts = detail
      .map((d) => (d && typeof d === "object" && "msg" in d ? String((d as { msg: unknown }).msg) : String(d)))
      .filter(Boolean);
    if (parts.length) return parts.join("; ");
  }
  if (status === HTTP.NO_RESPONSE) return API_MESSAGES.unreachable;
  return fallback;
}

/** An error response as an ApiError carrying the server's detail ("<status> <statusText>" without one). */
export async function responseError(res: Response): Promise<ApiError> {
  const body = await readJsonBody(res);
  return new ApiError(res.status, detailMessage(res.status, body, `${res.status} ${res.statusText}`), body);
}

/** Any thrown value as a message for the UI. */
export function errorMessage(e: unknown): string {
  if (e instanceof ApiError) return e.message;
  if (e instanceof Error) return e.message;
  return String(e);
}
