import { test } from "node:test";
import assert from "node:assert/strict";
import { Budget, OutlineTimeout } from "../../src/lib/outline/common.ts";
import { rows } from "../helpers/outline.ts";

test("runOutliner (the worker's path): prepare, parse and extract in one budget", async () => {
  const { loadOutliner, runOutliner } = await import("../../src/lib/outline/run.ts");
  const css = await loadOutliner("css");
  assert.deepEqual(rows(runOutliner(css, "less", "@a: 1;\n.b { .m(); }\n", new Budget())), ["selector .b @2"]);
  const sh = await loadOutliner("shell");
  assert.deepEqual(rows(runOutliner(sh, "", "x() { :; }\n", new Budget())), ["function x @1"]);
  // the SCSS / LESS preprocessing counts too: an expired budget gives up in it
  const big = ".a { .m(); }\n".repeat(20000);
  assert.throws(() => runOutliner(css, "less", big, new Budget(Date.now() - 1)), OutlineTimeout);
});
