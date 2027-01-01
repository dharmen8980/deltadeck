import { test } from "node:test";
import assert from "node:assert/strict";
import { OUTLINE_MAX_BYTES } from "../../src/lib/outline/constants.ts";
import { outlineTargetFor } from "../../src/lib/outline/index.ts";
import { computeOutline } from "../../src/lib/outline/worker-client.ts";
import { rows } from "../helpers/outline.ts";

const now = () => Promise.resolve();

test("computeOutline: loads the language lazily and parses in slices", async () => {
  let yields = 0;
  const yieldFn = () => {
    yields++;
    return Promise.resolve();
  };
  const py = await computeOutline(outlineTargetFor("py")!, "class A:\n    def f(self): pass\n", { yieldFn });
  assert.deepEqual(rows(py!), ["class A @1", "  method f @2"]);
  assert.ok(yields >= 1);
  const sh = await computeOutline(outlineTargetFor("sh")!, "x() { :; }\n", { yieldFn });
  assert.deepEqual(rows(sh!), ["function x @1"]);
  const css = await computeOutline(outlineTargetFor("less")!, "@a: 1;\n.b { .m(); }\n", { yieldFn });
  assert.deepEqual(rows(css!), ["selector .b @2"]);
});

test("computeOutline: size cap, time budget, abort", async () => {
  const target = outlineTargetFor("ts")!;
  assert.equal(await computeOutline(target, "x".repeat(OUTLINE_MAX_BYTES + 1), { yieldFn: now }), null);

  const big = Array.from({ length: 20000 }, (_, i) => `export function f${i}(a: number) { return a * ${i}; }`).join("\n");
  assert.equal(await computeOutline(target, big, { yieldFn: now, budgetMs: 1 }), null);

  const ctrl = new AbortController();
  ctrl.abort();
  await assert.rejects(computeOutline(target, "function f() {}", { yieldFn: now, signal: ctrl.signal }), { name: "AbortError" });
});
