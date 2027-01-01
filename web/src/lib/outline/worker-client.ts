// Where the code outline is computed. In the browser, in a module Worker (worker.ts), so a
// large file never blocks the page. Without workers (tests, or if the worker fails to start) it
// runs here, after an idle period, with the parse in short slices (main-thread.ts).

import { abortError } from "../util/abort.ts";
import { idle } from "../util/scheduling.ts";
import { createLazyWorker } from "../workers/lazy-worker.ts";
import type { OutlineSymbol } from "./common.ts";
import { OUTLINE_BUDGET_MS, OUTLINE_IDLE_TIMEOUT_MS, OUTLINE_MAX_BYTES } from "./constants.ts";
import type { OutlineRequest, OutlineResponse, OutlineTarget } from "./run.ts";

/** Resolve on the next idle period (or soon, where there is no requestIdleCallback). */
const idleSlice = () => idle({ timeout: OUTLINE_IDLE_TIMEOUT_MS });

/** The main-thread fallback: its own chunk, only loaded when there is no worker. */
async function computeHere(
  target: OutlineTarget,
  text: string,
  opts: { signal?: AbortSignal; budgetMs?: number; yieldFn?: () => Promise<void> },
): Promise<OutlineSymbol[] | null> {
  const { computeOnMainThread } = await import("./main-thread.ts");
  return computeOnMainThread(target, text, { budgetMs: OUTLINE_BUDGET_MS, yieldFn: idleSlice, ...opts });
}

// ---- the worker: one, started on first use; jobs keep their order ----

interface Job {
  req: OutlineRequest;
  resolve: (v: OutlineSymbol[] | null) => void;
  reject: (e: unknown) => void;
}

let nextId = 1;
const jobs = new Map<number, Job>();

/** Could not load (or crashed): `usable` turns false and the open jobs finish here instead. */
const worker = createLazyWorker<OutlineResponse>({
  make: () => new Worker(new URL("./worker.ts", import.meta.url), { type: "module", name: "outline" }),
  onMessage: (data) => {
    const job = jobs.get(data.id);
    if (!job) return;
    jobs.delete(data.id);
    worker.stopWhenIdle();
    if ("error" in data) job.reject(new Error(data.error));
    else job.resolve(data.symbols);
  },
  onError: () => runOpenJobsHere(),
  busy: () => jobs.size > 0,
});

/** Stop the worker (an aborted job may still be running in it) and hand the other jobs to a new one. */
function restartWorker() {
  worker.stop();
  const w = worker.get();
  if (w) for (const job of jobs.values()) w.postMessage(job.req);
  else runOpenJobsHere();
}

/** Without a worker: finish the open jobs on this thread. */
function runOpenJobsHere() {
  const open = [...jobs.values()];
  jobs.clear();
  for (const job of open)
    computeHere(job.req.target, job.req.text, { budgetMs: job.req.budgetMs }).then(job.resolve, job.reject);
}

function computeInWorker(
  w: Worker,
  target: OutlineTarget,
  text: string,
  budgetMs: number,
  signal?: AbortSignal,
): Promise<OutlineSymbol[] | null> {
  return new Promise((resolve, reject) => {
    const req: OutlineRequest = { id: nextId++, target, text, budgetMs };
    const done = () => signal?.removeEventListener("abort", onAbort);
    const onAbort = () => {
      if (!jobs.delete(req.id)) return;
      reject(abortError());
      if (jobs.size) restartWorker();
      else {
        // nothing else waiting: just stop it (the aborted job may still be running); the next job starts a new one
        worker.stop();
      }
    };
    jobs.set(req.id, {
      req,
      resolve: (v) => {
        done();
        resolve(v);
      },
      reject: (e) => {
        done();
        reject(e);
      },
    });
    signal?.addEventListener("abort", onAbort, { once: true });
    w.postMessage(req);
  });
}

/**
 * The outline of `text`, computed off the critical path: in the outline
 * worker when there is one, else on this thread in idle time. Resolves to null
 * when the file is too large or the time budget runs out; rejects with an
 * AbortError when `signal` aborts.
 */
export async function computeOutline(
  target: OutlineTarget,
  text: string,
  opts: { signal?: AbortSignal; budgetMs?: number; yieldFn?: () => Promise<void> } = {},
): Promise<OutlineSymbol[] | null> {
  if (text.length > OUTLINE_MAX_BYTES) return null;
  if (opts.signal?.aborted) throw abortError();
  const w = worker.get();
  if (w) return computeInWorker(w, target, text, opts.budgetMs ?? OUTLINE_BUDGET_MS, opts.signal);
  return computeHere(target, text, opts);
}
