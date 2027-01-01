import { test } from "node:test";
import assert from "node:assert/strict";
import { registerFindSource, subscribeFindSources, type FindSource } from "../../src/lib/find/registry.ts";

test("registry: relink says the set changed, changed names the source", () => {
  const src: FindSource = { kind: "dom", root: () => null };
  const seen: (FindSource | null)[] = [];
  const stop = subscribeFindSources((c) => seen.push(c));
  const h = registerFindSource(src);
  h.changed();
  h.relink();
  h.unregister();
  stop();
  assert.deepEqual(seen, [null, src, null, null]);
});
