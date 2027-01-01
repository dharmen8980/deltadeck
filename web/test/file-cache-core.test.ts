import { test } from "node:test";
import assert from "node:assert/strict";
import { FileStore, PrefetchQueue, SharedRequests } from "../src/lib/file-cache-core.ts";

const v1 = { mtime: 1.5, size: 10 };
const v2 = { mtime: 2.5, size: 12 };

test("FileStore answers only for the exact version it was read at", () => {
  const s = new FileStore(10, 1000);
  s.put("a.md", "content", v1, "one", 3);
  assert.equal(s.get("a.md", "content", v1), "one");
  assert.equal(s.get("a.md", "content", v2), undefined);
  assert.equal(s.get("a.md", "docx", v1), undefined);
  // a newer version drops what was read from the older one
  s.put("a.md", "content", v1, "one", 3);
  s.put("a.md", "csv:0", v1, "page", 4);
  s.put("a.md", "content", v2, "two", 3);
  assert.equal(s.get("a.md", "csv:0", v1), undefined);
  assert.equal(s.get("a.md", "content", v2), "two");
  assert.equal(s.bytes, 3);
});

test("FileStore drops the least recently used paths beyond its limits", () => {
  const s = new FileStore(2, 100, 60);
  s.put("a", "content", v1, "a", 10);
  s.put("b", "content", v1, "b", 10);
  s.get("a", "content", v1); // a is now the most recent
  s.put("c", "content", v1, "c", 10);
  assert.equal(s.get("b", "content", v1), undefined);
  assert.equal(s.get("a", "content", v1), "a");
  assert.equal(s.size, 2);
  // bytes: a large value pushes the others out, one over the item limit is not kept
  s.put("d", "content", v1, "d", 55);
  s.put("e", "content", v1, "e", 50);
  assert.equal(s.get("d", "content", v1), undefined);
  assert.equal(s.get("e", "content", v1), "e");
  assert.ok(s.bytes <= 100);
  s.put("f", "content", v1, "f", 61);
  assert.equal(s.get("f", "content", v1), undefined);
  // replacing a value with one too large to keep drops the old one too
  s.put("e", "content", v2, "e2", 61);
  assert.equal(s.get("e", "content", v1), undefined);
});

test("FileStore keeps only what was read from the version given", () => {
  const s = new FileStore(10, 1000);
  s.put("a.md", "content", v2, "new", 3);
  s.put("b.md", "content", v1, "old", 3);
  s.keepOnly("a.md", v2); // already read from the new version: kept
  s.keepOnly("b.md", v2);
  assert.equal(s.get("a.md", "content", v2), "new");
  assert.equal(s.get("b.md", "content", v1), undefined);
  assert.equal(s.size, 1);
  assert.equal(s.bytes, 3);
});

test("FileStore forgets a path and everything below a folder", () => {
  const s = new FileStore(10, 1000);
  s.put("docs/a.md", "content", v1, "a", 1);
  s.put("docs/sub/b.md", "content", v1, "b", 1);
  s.put("docs2/c.md", "content", v1, "c", 1);
  s.forget("docs");
  assert.equal(s.get("docs/a.md", "content", v1), undefined);
  assert.equal(s.get("docs/sub/b.md", "content", v1), undefined);
  assert.equal(s.get("docs2/c.md", "content", v1), "c");
  assert.equal(s.bytes, 1);
  s.clear();
  assert.equal(s.size, 0);
  assert.equal(s.bytes, 0);
});

test("FileStore drops older values of the path being written once over its byte limit", () => {
  const s = new FileStore(10, 100, 40);
  s.put("other", "content", v1, "o", 30);
  for (let i = 0; i < 10; i++) s.put("big.csv", `csv:${i}`, v1, `p${i}`, 30);
  assert.ok(s.bytes <= 100);
  assert.equal(s.get("other", "content", v1), undefined);
  assert.equal(s.get("big.csv", "csv:9", v1), "p9");
  assert.equal(s.get("big.csv", "csv:8", v1), "p8");
  assert.equal(s.get("big.csv", "csv:0", v1), undefined);
});

function deferred<T>() {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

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

test("PrefetchQueue runs at most `limit` at once, newest first, and cancels", async () => {
  const q = new PrefetchQueue(2, 3);
  const started: string[] = [];
  const pending = new Map<string, ReturnType<typeof deferred<void>>>();
  const aborted: string[] = [];
  const job = (k: string) => (s: AbortSignal) => {
    started.push(k);
    const d = deferred<void>();
    pending.set(k, d);
    s.addEventListener("abort", () => {
      aborted.push(k);
      d.resolve();
    });
    return d.promise;
  };
  q.add("a", job("a"));
  q.add("b", job("b"));
  q.add("c", job("c"));
  q.add("d", job("d"));
  q.add("a", job("a")); // running: ignored
  assert.deepEqual(started, ["a", "b"]);
  assert.equal(q.queued, 2);
  q.cancel("c"); // waiting: removed
  q.cancel("b"); // running: aborted
  assert.deepEqual(aborted, ["b"]);
  await new Promise((res) => setTimeout(res, 0));
  assert.deepEqual(started, ["a", "b", "d"]);
  // only the newest `maxWaiting` wait
  for (const k of ["e", "f", "g", "h"]) q.add(k, job(k));
  assert.equal(q.queued, 3);
  pending.get("a")!.resolve();
  await new Promise((res) => setTimeout(res, 0));
  assert.deepEqual(started.slice(3), ["h"]);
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
