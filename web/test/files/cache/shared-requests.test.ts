import { test } from "node:test";
import assert from "node:assert/strict";
import { SharedRequests } from "../../../src/lib/files/cache/shared-requests.ts";
import { deferred } from "../../helpers/deferred.ts";

test("SharedRequests runs one request for callers asking together", async () => {
  const r = new SharedRequests();
  let starts = 0;
  const d = deferred<string>();
  const start = () => {
    starts++;
    return d.promise;
  };
  const a = r.run("k", start);
  const b = r.run("k", start);
  assert.equal(starts, 1);
  assert.ok(r.has("k"));
  d.resolve("text");
  assert.deepEqual(await Promise.all([a, b]), ["text", "text"]);
  assert.ok(!r.has("k"));
  // once settled, a new call starts a new request
  await r.run("k", () => Promise.resolve("again"));
  assert.equal(starts, 1);
});

test("SharedRequests aborts the request only when every caller gave up", async () => {
  const r = new SharedRequests();
  let signal: AbortSignal | null = null;
  const d = deferred<string>();
  const start = (s: AbortSignal) => {
    signal = s;
    s.addEventListener("abort", () => d.reject(Object.assign(new Error("aborted"), { name: "AbortError" })));
    return d.promise;
  };
  const c1 = new AbortController();
  const c2 = new AbortController();
  const a = r.run("k", start, c1.signal);
  const b = r.run("k", start, c2.signal);
  c1.abort();
  await assert.rejects(a, { name: "AbortError" });
  assert.equal(signal!.aborted, false); // the second caller still waits
  c2.abort();
  await assert.rejects(b, { name: "AbortError" });
  assert.equal(signal!.aborted, true);
  assert.ok(!r.has("k"));
  // an already aborted signal starts nothing
  await assert.rejects(r.run("k", () => assert.fail("started"), c1.signal), { name: "AbortError" });
});

test("SharedRequests passes errors to every caller", async () => {
  const r = new SharedRequests();
  const d = deferred<string>();
  const a = r.run("k", () => d.promise);
  const b = r.run("k", () => d.promise);
  d.reject(new Error("413"));
  await assert.rejects(a, /413/);
  await assert.rejects(b, /413/);
  assert.ok(!r.has("k"));
});


test("SharedRequests: a detached request still answers its callers, later ones start anew", async () => {
  const r = new SharedRequests();
  const d = deferred<string>();
  let current: (() => boolean) | null = null;
  const a = r.run("k", (_s, cur) => {
    current = cur;
    return d.promise;
  });
  assert.equal(current!(), true);
  r.detach((k) => k === "k");
  assert.ok(!r.has("k"));
  assert.equal(current!(), false);
  const b = r.run("k", () => Promise.resolve("new"));
  d.resolve("old");
  assert.equal(await a, "old");
  assert.equal(await b, "new");
  // a detached request is aborted once its last caller gives up
  let signal: AbortSignal | null = null;
  const c = new AbortController();
  const e = r.run("j", (s) => {
    signal = s;
    return new Promise<string>(() => {});
  }, c.signal);
  r.detach(() => true);
  c.abort();
  await assert.rejects(e, { name: "AbortError" });
  assert.equal(signal!.aborted, true);
});
