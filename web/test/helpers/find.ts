// Shared helpers of the find tests.
import assert from "node:assert/strict";
import { compileFind, DEFAULT_FIND_OPTIONS, findInText, type FindOptions } from "../../src/lib/find/core.ts";

/** the default options with some changed */
export const opts = (o: Partial<FindOptions> = {}): FindOptions => ({ ...DEFAULT_FIND_OPTIONS, ...o });

/** the query compiled (asserting it compiles) */
export function re(q: string, o: Partial<FindOptions> = {}): RegExp {
  const c = compileFind(q, opts(o));
  assert.ok(c && c.ok, `compiles: ${q}`);
  return c.re;
}

/** the matched texts of `q` in `text` */
export const spans = (text: string, q: string, o: Partial<FindOptions> = {}) => {
  const r = findInText(text, re(q, o));
  return r.starts.map((s, i) => text.slice(s, r.ends[i]));
};
