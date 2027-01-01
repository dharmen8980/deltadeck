// Turning an API error into what a view says.

import { HTTP } from "../constants/http-status.ts";
import { ApiError } from "./http.ts";

/** The HTTP status of a failed request; HTTP.NO_RESPONSE for no response or another error. */
export function errorStatus(error: unknown): number {
  return error instanceof ApiError ? error.status : HTTP.NO_RESPONSE;
}

/** The title for `error`: its status's entry in `titles`, else `fallback`. */
export function errorTitle(error: unknown, titles: Partial<Record<number, string>>, fallback: string): string {
  return titles[errorStatus(error)] ?? fallback;
}

/** Whether `error` is a failed request that got `status`. */
export function hasStatus(error: unknown, status: number): boolean {
  return errorStatus(error) === status;
}
