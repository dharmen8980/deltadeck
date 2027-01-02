#!/usr/bin/env node
// Checks every code and test reference in docs/requirements/functional.md and non-functional.md:
// the file must exist and each named symbol (identifier, route path, "@media" text, test name)
// must appear in it. Free-text notes in a symbol list are skipped.
// Usage: node scripts/check-requirements.mjs [--verbose]  (exit 1 when a reference is stale)
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  CODE_BASES, TEST_BASES, codeRefs, learnConstants, matchSymbol, matchTest, testRefs,
} from "./requirements-refs.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const DOCS = ["docs/requirements/functional.md", "docs/requirements/non-functional.md"];
const CODE_COLS = new Set(["Code", "Defined at"]);
const TEST_COLS = new Set(["Tests", "Verified by"]);
const ROW_ID = /^(N?FR-[A-Z0-9-]+)/;
const verbose = process.argv.includes("--verbose");

const cache = new Map();
function read(file) {
  if (!cache.has(file)) cache.set(file, readFileSync(file, "utf8"));
  return cache.get(file);
}

// All existing files a relative path can mean (a folder reads as the text of nothing).
function locate(path, bases) {
  const hits = [];
  for (const base of bases) {
    const full = join(ROOT, base, path);
    if (path.includes("*")) {
      const dir = dirname(full);
      const glob = new RegExp(`^${basename(full).replace(/[.]/g, "\\.").replace(/\*/g, ".*")}$`);
      if (existsSync(dir)) {
        for (const f of readdirSync(dir)) if (glob.test(f)) hits.push(join(dir, f));
      }
    } else if (existsSync(full)) hits.push(full);
  }
  return hits;
}

const textOf = (files) => files.filter((f) => statSync(f).isFile()).map(read).join("\n");

function testBases(path) {
  const name = basename(path);
  for (const [re, bases] of TEST_BASES) if (re.test(name)) return bases;
  return CODE_BASES;
}

function* rows(doc) {
  let header = null;
  for (const line of read(join(ROOT, doc)).split("\n")) {
    if (!line.startsWith("|")) {
      header = null;
      continue;
    }
    const cells = line.slice(1, line.trimEnd().endsWith("|") ? -1 : undefined).split(/(?<!\\)\|/).map((c) => c.trim());
    if (!header) header = cells;
    else if (!/^-+$/.test(cells[0]) && ROW_ID.test(cells[0])) yield { header, cells };
  }
}

const SERVER = join(ROOT, "server", "deltadeck");
learnConstants(
  readdirSync(SERVER, { recursive: true }).filter((f) => f.endsWith(".py")).map((f) => read(join(SERVER, f))),
);

const problems = [];
const counts = { rows: 0, files: 0, symbols: 0, tests: 0, notes: 0 };

for (const doc of DOCS) {
  for (const { header, cells } of rows(doc)) {
    const id = cells[0].match(ROW_ID)[1];
    counts.rows++;
    header.forEach((col, i) => {
      const cell = cells[i] ?? "";
      if (CODE_COLS.has(col)) {
        for (const { path, symbols } of codeRefs(cell)) {
          counts.files++;
          const files = locate(path, CODE_BASES);
          if (!files.length) {
            problems.push(`${id}  ${path}: file not found`);
            continue;
          }
          const text = textOf(files);
          for (const sym of symbols) {
            const res = matchSymbol(text, sym);
            if (res === "note") {
              counts.notes++;
              if (verbose) console.log(`  note ${id}  ${path} (${sym})`);
              continue;
            }
            counts.symbols++;
            if (res === "missing") problems.push(`${id}  ${path}: symbol "${sym}" not found`);
          }
        }
      } else if (TEST_COLS.has(col)) {
        for (const { path, test } of testRefs(cell)) {
          counts.files++;
          const files = locate(path, testBases(path));
          if (!files.length) {
            problems.push(`${id}  ${path}: test file not found`);
            continue;
          }
          if (test === null) continue;
          counts.tests++;
          if (!matchTest(textOf(files), test)) problems.push(`${id}  ${path}::${test}: test not found`);
        }
      }
    });
  }
}

const summary = `${counts.rows} rows, ${counts.files} file refs, ${counts.symbols} symbols, ${counts.tests} tests (${counts.notes} free-text notes skipped)`;
if (problems.length) {
  console.error(`check-requirements: ${problems.length} stale reference(s) (${summary}):`);
  for (const p of problems) console.error(`  ${p}`);
  process.exit(1);
}
console.log(`check-requirements: ok (${summary})`);
