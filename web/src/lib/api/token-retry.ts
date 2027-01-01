// The token gates' retry: a 403 may mean the server restarted with a new per-launch token.
// No `@/` imports: reached from tested modules.

import { HTTP } from "../constants/http-status.ts";

export interface TokenRetry {
  /** the token the request was sent with */
  current: () => string;
  /** re-reads the token (null: none); no retry when absent */
  refresh?: (() => Promise<string | null>) | null;
  /** keeps a fresh token for this and later requests */
  use: (fresh: string) => void;
}

/** Sends; on a 403 re-reads the token once and, when it changed, sends again with the new one. */
export async function withTokenRetry(send: () => Promise<Response>, t: TokenRetry): Promise<Response> {
  const res = await send();
  if (res.status !== HTTP.FORBIDDEN || !t.refresh) return res;
  const before = t.current();
  const fresh = await t.refresh().catch(() => null);
  if (!fresh || fresh === before) return res;
  t.use(fresh);
  return send();
}
