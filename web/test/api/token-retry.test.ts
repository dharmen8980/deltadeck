import assert from "node:assert/strict";
import test from "node:test";
import { withTokenRetry } from "../../src/lib/api/token-retry.ts";

test("withTokenRetry: one retry with a changed token on 403 only", async () => {
  let token = "old";
  const sent: string[] = [];
  const send = () => {
    sent.push(token);
    return Promise.resolve(new Response("{}", { status: token === "old" ? 403 : 200 }));
  };
  const res = await withTokenRetry(send, { current: () => token, refresh: async () => "new", use: (t) => (token = t) });
  assert.equal(res.status, 200);
  assert.deepEqual(sent, ["old", "new"]);

  // same token back, no refresher, or a refresh that fails: no retry
  for (const refresh of [async () => "old", null, async () => Promise.reject(new Error("x"))]) {
    token = "old";
    sent.length = 0;
    const r = await withTokenRetry(send, { current: () => token, refresh, use: (t) => (token = t) });
    assert.equal(r.status, 403);
    assert.deepEqual(sent, ["old"]);
  }
});
