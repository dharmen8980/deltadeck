import assert from "node:assert/strict";
import test from "node:test";
import { ApiError, detailMessage, fetchOrThrow, isAbortError, responseError } from "../../src/lib/api/http.ts";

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
