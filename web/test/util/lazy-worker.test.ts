import assert from "node:assert/strict";
import test from "node:test";
import { createLazyWorker } from "../../src/lib/workers/lazy-worker.ts";

class FakeWorker {
  static made = 0;
  terminated = false;
  onmessage: ((e: MessageEvent) => void) | null = null;
  onerror: ((e: { preventDefault(): void }) => void) | null = null;
  constructor() {
    FakeWorker.made++;
  }
  terminate() {
    this.terminated = true;
  }
}

// createLazyWorker checks for a Worker global (missing under node)
(globalThis as { Worker?: unknown }).Worker ??= FakeWorker;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function setup(idleMs = 10) {
  let busy = false;
  const got: unknown[] = [];
  let errors = 0;
  let stops = 0;
  const lw = createLazyWorker<string>({
    make: () => new FakeWorker() as unknown as Worker,
    onMessage: (d) => got.push(d),
    onError: () => errors++,
    busy: () => busy,
    onStop: () => stops++,
    idleMs,
  });
  return { lw, got, setBusy: (b: boolean) => (busy = b), errors: () => errors, stops: () => stops };
}

test("lazy worker: started once on first get, messages reach onMessage", () => {
  const { lw, got } = setup();
  const before = FakeWorker.made;
  const w = lw.get() as unknown as FakeWorker;
  assert.equal(lw.get() as unknown, w);
  assert.equal(FakeWorker.made, before + 1);
  w.onmessage?.({ data: "hi" } as MessageEvent);
  assert.deepEqual(got, ["hi"]);
});

test("lazy worker: stopWhenIdle stops after the idle time unless busy; get cancels it", async () => {
  const { lw, setBusy, stops } = setup();
  const w = lw.get() as unknown as FakeWorker;
  lw.stopWhenIdle();
  await sleep(25);
  assert.ok(w.terminated);
  assert.equal(stops(), 1);

  const w2 = lw.get() as unknown as FakeWorker;
  lw.stopWhenIdle();
  lw.get(); // new work came in
  await sleep(25);
  assert.ok(!w2.terminated);

  setBusy(true);
  lw.stopWhenIdle();
  await sleep(25);
  assert.ok(!w2.terminated);
});

test("lazy worker: an error disables it for good", () => {
  const { lw, errors } = setup();
  const w = lw.get() as unknown as FakeWorker;
  let prevented = false;
  w.onerror?.({ preventDefault: () => (prevented = true) });
  assert.ok(prevented && w.terminated);
  assert.equal(errors(), 1);
  assert.equal(lw.usable, false);
  assert.equal(lw.get(), null);
});

test("lazy worker: a throwing factory disables it", () => {
  const lw = createLazyWorker<string>({
    make: () => {
      throw new Error("no module workers");
    },
    onMessage: () => undefined,
    onError: () => undefined,
    busy: () => false,
  });
  assert.equal(lw.get(), null);
  assert.equal(lw.usable, false);
});
