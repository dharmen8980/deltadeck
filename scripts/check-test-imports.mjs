#!/usr/bin/env node
// web/test runs under plain `node --test`, which cannot resolve the "@/" path alias. Every web/src
// module a test reaches (directly or through relative imports) must use relative imports only,
// type-only ones included. Usage: node scripts/check-test-imports.mjs  (exit 1 on a violation)
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const TEST_DIR = join(ROOT, "web", "test");
const ALIAS = "@/";
// import/export ... from "x", import "x", import("x")
const SPECIFIER = /(?:\bfrom\s*|\bimport\s*\(?\s*)["']([^"']+)["']/g;

function specifiers(file) {
  const text = readFileSync(file, "utf8");
  return [...text.matchAll(SPECIFIER)].map((m) => ({
    spec: m[1],
    line: text.slice(0, m.index).split("\n").length,
  }));
}

function resolveRelative(from, spec) {
  const base = resolve(dirname(from), spec);
  const candidates = [base, `${base}.ts`, `${base}.tsx`, join(base, "index.ts")];
  return candidates.find((c) => existsSync(c) && statSync(c).isFile()) ?? null;
}

const queue = readdirSync(TEST_DIR, { recursive: true })
  .filter((f) => f.endsWith(".ts") && !f.split(/[\\/]/).includes("fixtures"))
  .map((f) => join(TEST_DIR, f));
const seen = new Set(queue);
const problems = [];

while (queue.length) {
  const file = queue.shift();
  for (const { spec, line } of specifiers(file)) {
    const rel = relative(ROOT, file);
    if (spec.startsWith(ALIAS)) {
      problems.push(`${rel}:${line}  imports "${spec}" (use a relative path: web/test runs without the alias)`);
    } else if (spec.startsWith(".")) {
      const target = resolveRelative(file, spec);
      if (!target) problems.push(`${rel}:${line}  cannot resolve "${spec}"`);
      else if (!seen.has(target)) {
        seen.add(target);
        queue.push(target);
      }
    }
  }
}

if (problems.length) {
  console.error(`check-test-imports: ${problems.length} problem(s) in modules reached from web/test:`);
  for (const p of problems) console.error(`  ${p}`);
  process.exit(1);
}
console.log(`check-test-imports: ok (${seen.size} files reached from web/test, no "${ALIAS}" imports)`);
