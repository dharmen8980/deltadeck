// Shared helpers of the diff and review tests.
import assert from "node:assert/strict";
import { diffLineRows, type LineDiff } from "../../src/lib/diff/line-diff.ts";

/** n lines ("line 1" ...), each ending with a newline */
export const numberedLines = (n: number, f: (i: number) => string = (i) => `line ${i}`) =>
  Array.from({ length: n }, (_, i) => f(i + 1)).join("\n") + "\n";

/** the lines joined, with a final newline */
export const text = (lines: string[]) => lines.join("\n") + "\n";

export function must<T>(d: T | null): T {
  assert.ok(d, "diff gave up");
  return d;
}

/** As the banner diffs (diffVersions): normalized. */
export const normalizedDiff = (a: string, b: string): LineDiff => must(diffLineRows(a, b, { normalize: true }));
