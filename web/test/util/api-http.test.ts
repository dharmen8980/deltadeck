import assert from "node:assert/strict";
import test from "node:test";
import { ApiError, detailMessage, fetchOrThrow, isAbortError, responseError } from "../../src/lib/api/http.ts";
import { qs, qsAlways, qsRepeat } from "../../src/lib/api/query.ts";
import { withTokenRetry } from "../../src/lib/api/token-retry.ts";

test("qs: drops nullish values, '' when none are left", () => {
  assert.equal(qs({ path: "a b/ü", n: 0, x: undefined, y: null }), "?path=a+b%2F%C3%BC&n=0");
  assert.equal(qs({ x: undefined }), "");
});

test("qsAlways: keeps the '?' when empty (the edit client's URLs)", () => {
  assert.equal(qsAlways({ limit: 50 }), "?limit=50");
  assert.equal(qsAlways({ x: undefined }), "?");
});

test("qsRepeat: a repeated parameter, encodeURIComponent-encoded (not '+' for spaces)", () => {
  assert.equal(qsRepeat("path", ["a b", "c&d"]), "&path=a%20b&path=c%26d");
  assert.equal(qsRepeat("path", []), "");
});

test("detailMessage: string detail, FastAPI validation list, unreachable, fallback", () => {
  assert.equal(detailMessage(400, { detail: "bad name" }, "f"), "bad name");
  assert.equal(detailMessage(422, { detail: [{ msg: "a" }, { msg: "b" }] }, "f"), "a; b");
  assert.equal(detailMessage(0, null, "f"), "Cannot reach the viewer server.");
  assert.equal(detailMessage(500, "oops", "f"), "f");
});

test("responseError: the detail, else '<status> <statusText>'", async () => {
  const e1 = await responseError(new Response(JSON.stringify({ detail: "nope" }), { status: 409 }));
  assert.ok(e1 instanceof ApiError);
  assert.equal(e1.status, 409);
  assert.equal(e1.message, "nope");
  const e2 = await responseError(new Response("<html>", { status: 502, statusText: "Bad Gateway" }));
  assert.equal(e2.message, "502 Bad Gateway");
  assert.equal(e2.body, null);
});

test("fetchOrThrow: a network error becomes ApiError(0); an abort is rethrown", async () => {
  await assert.rejects(
    fetchOrThrow(() => Promise.reject(new TypeError("failed")), "down"),
    (e: unknown) => e instanceof ApiError && e.status === 0 && e.message === "down",
  );
  const abort = Object.assign(new Error("x"), { name: "AbortError" });
  await assert.rejects(fetchOrThrow(() => Promise.reject(abort)), (e: unknown) => e === abort && isAbortError(e));
});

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
