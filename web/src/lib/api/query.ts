// Query strings for the API clients. The variants differ on purpose (callers' URLs stay exactly
// as they were): qs drops nullish values and gives "" when nothing is left, qsAlways keeps the "?".

export type QueryParams = Record<string, string | number | undefined | null>;

function params(p: QueryParams): URLSearchParams {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(p)) if (v !== undefined && v !== null) sp.set(k, String(v));
  return sp;
}

/** "?a=1&b=2" without the nullish values; "" when none are left. */
export function qs(p: QueryParams): string {
  const s = params(p).toString();
  return s ? `?${s}` : "";
}

/** "?a=1&b=2" without the nullish values; "?" when none are left. */
export function qsAlways(p: QueryParams): string {
  return `?${params(p).toString()}`;
}

/** "&key=v1&key=v2" (each value encoded), to append a repeated parameter to a query. */
export function qsRepeat(key: string, values: readonly string[]): string {
  return values.map((v) => `&${key}=${encodeURIComponent(v)}`).join("");
}
