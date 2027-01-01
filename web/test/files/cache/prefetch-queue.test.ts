import { test } from "node:test";
import assert from "node:assert/strict";
import { PrefetchQueue } from "../../../src/lib/files/cache/prefetch-queue.ts";
import { deferred } from "../../helpers/deferred.ts";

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

