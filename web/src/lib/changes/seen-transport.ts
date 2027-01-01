// Requests to /api/seen*: the roots gate (X-Root-Token, JSON body naming the root and this tab's
// client id, one retry with a fresh token on 403) and the keepalive body cap for commits sent as
// the page goes away.
//
// No `@/` imports (relative `.ts` ones are fine): the unit tests run this file directly under node.

import { GATED_FETCH_INIT } from "../api/http.ts";
import { CONTENT_TYPE_JSON, HEADERS } from "../api/routes.ts";
import { withTokenRetry } from "../api/token-retry.ts";
import { JSON_ESCAPE_WORST_FACTOR, KEEPALIVE_ENVELOPE_BYTES, KEEPALIVE_MAX, UTF8_MAX_BYTES_PER_UNIT } from "./constants.ts";
import type { StoreOptions } from "./seen-types.ts";

/** An upper bound of the UTF-8 length of `s` (exact only when the estimate is too big to fit). */
const utf8UpperBound = (s: string) =>
  s.length * UTF8_MAX_BYTES_PER_UNIT <= KEEPALIVE_MAX ? s.length * UTF8_MAX_BYTES_PER_UNIT : new TextEncoder().encode(s).length;

/**
 * Whether a commit carrying `text` might not fit a keepalive body, so its digest is worth
 * computing ahead of time (JSON escaping takes at most 6 bytes per UTF-16 unit). `extra` is the
 * length of the other strings in the body (root and file path, at most 3 UTF-8 bytes per unit).
 */
export function needsDigest(text: string | null | undefined, extra = 0): text is string {
  return (
    typeof text === "string" &&
    text.length * JSON_ESCAPE_WORST_FACTOR + extra * UTF8_MAX_BYTES_PER_UNIT + KEEPALIVE_ENVELOPE_BYTES > KEEPALIVE_MAX
  );
}

class HttpError extends Error {
  readonly status: number;
  constructor(status: number) {
    super(`HTTP ${status}`);
    this.status = status;
  }
}

export interface SeenTransport {
  /** the JSON body of a write: root, client id and `json`'s fields */
  bodyOf(json: unknown): string;
  /** the body fits a keepalive request (UTF-8 bytes) */
  fitsKeepalive(body: string): boolean;
  /** one request; throws HttpError on an error status */
  call<T>(method: "GET" | "POST", url: string, json?: unknown, keepalive?: boolean): Promise<T>;
}

export function seenTransport(root: string, clientId: string, opts: StoreOptions): SeenTransport {
  const doFetch = opts.fetch ?? ((...a: Parameters<typeof fetch>) => fetch(...a));
  let token = opts.token;

  const bodyOf = (json: unknown) => JSON.stringify({ root, client: clientId, ...(json as object) });
  // UTF-8 bytes
  const fitsKeepalive = (body: string) => body.length <= KEEPALIVE_MAX && utf8UpperBound(body) <= KEEPALIVE_MAX;

  const send = (method: "GET" | "POST", url: string, json?: unknown, keepalive = false) => {
    const init: RequestInit = { method, ...GATED_FETCH_INIT };
    if (method === "POST") {
      const body = bodyOf(json);
      init.headers = { [HEADERS.contentType]: CONTENT_TYPE_JSON, [HEADERS.rootToken]: token() };
      init.body = body;
      // a bigger body goes as a normal request (it may not finish if the page unloads)
      if (keepalive && fitsKeepalive(body)) init.keepalive = true;
    }
    return doFetch(url, init);
  };

  const call = async <T>(method: "GET" | "POST", url: string, json?: unknown, keepalive = false): Promise<T> => {
    const res = await withTokenRetry(() => send(method, url, json, keepalive), {
      current: () => token(),
      refresh: method === "POST" ? opts.refreshToken : null,
      use: (fresh) => void (token = () => fresh),
    });
    if (!res.ok) throw new HttpError(res.status);
    return (await res.json()) as T;
  };

  return { bodyOf, fitsKeepalive, call };
}
