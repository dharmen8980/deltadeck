#!/usr/bin/env node
// File-size ratchet. Counts code lines (non-blank, not comment-only) per source file:
//   source: warn > 250, fail > 300      tests: warn > 300, fail > 400
// Exempt: web/src/components/ui/** (shadcn) and any file with "size-exempt: <reason>" on lines 1-3.
// scripts/size-baseline.json lists today's offenders with their counts: a listed file fails only
// if it grows. The baseline may only shrink: an entry that is fixed, smaller or gone is "stale" and
// fails until `--update` rewrites the file (which never adds entries or raises counts; with no
// baseline file it seeds one from today's offenders).
// Usage: node scripts/check-sizes.mjs [--update] [--verbose]
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const BASELINE = join(ROOT, "scripts", "size-baseline.json");
const LIMITS = {
  source: { warn: 250, fail: 300 },
  test: { warn: 300, fail: 400 },
};
const EXEMPT_MARKER = "size-exempt:";
const EXEMPT_MARKER_LINES = 3;
const EXEMPT_DIRS = ["web/src/components/ui/"];
const SKIP_DIRS = new Set(["node_modules", "__pycache__", ".next", "out", "dist", "build"]);

// [directory, extensions, kind, comment style]
const GROUPS = [
  ["server/deltadeck", [".py"], "source", "hash"],
  ["server/tests", [".py"], "test", "hash"],
  ["web/src", [".ts", ".tsx"], "source", "c"],
  ["web/test", [".ts", ".tsx"], "test", "c"],
  ["desktop/src", [".ts"], "source", "c"],
  ["desktop/test", [".ts", ".js"], "test", "c"],
  ["site/src", [".ts", ".tsx"], "source", "c"],
];

function* walk(dir) {
  if (!existsSync(dir)) return;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) yield* walk(join(dir, entry.name));
    } else yield join(dir, entry.name);
  }
}

/** Non-blank lines that are not only a comment. "#" for Python; "//" and block comments for C-style. */
function countCodeLines(text, style) {
  let count = 0;
  let inBlock = false;
  for (const raw of text.split("\n")) {
    let line = raw.trim();
    if (style === "hash") {
      if (line && !line.startsWith("#")) count++;
      continue;
    }
    if (inBlock) {
      const end = line.indexOf("*/");
      if (end === -1) continue;
      inBlock = false;
      line = line.slice(end + 2).trim();
    }
    while (line.startsWith("/*")) {
      const end = line.indexOf("*/", 2);
      if (end === -1) {
        inBlock = true;
        line = "";
        break;
      }
      line = line.slice(end + 2).trim();
    }
    if (line && !line.startsWith("//")) count++;
  }
  return count;
}

function isExempt(rel, text) {
  if (EXEMPT_DIRS.some((d) => rel.startsWith(d))) return true;
  return text.split("\n", EXEMPT_MARKER_LINES).some((l) => l.includes(EXEMPT_MARKER));
}

function measure() {
  const files = new Map();
  for (const [dir, exts, kind, style] of GROUPS) {
    for (const file of walk(join(ROOT, dir))) {
      if (!exts.some((e) => file.endsWith(e)) || file.endsWith(".d.ts")) continue;
      const rel = relative(ROOT, file).split("\\").join("/");
      const text = readFileSync(file, "utf8");
      if (isExempt(rel, text)) continue;
      files.set(rel, { kind, lines: countCodeLines(text, style) });
    }
  }
  return files;
}

function loadBaseline() {
  return existsSync(BASELINE) ? JSON.parse(readFileSync(BASELINE, "utf8")) : {};
}

function main(args) {
  const files = measure();
  const baseline = loadBaseline();
  const seeding = args.includes("--update") && !existsSync(BASELINE);
  const failures = [];
  const warnings = [];
  const stale = [];
  const next = {};

  for (const [rel, { kind, lines }] of [...files].sort()) {
    const { warn, fail } = LIMITS[kind];
    const allowed = baseline[rel];
    if (lines > fail) {
      if (seeding) next[rel] = lines;
      else if (allowed === undefined) failures.push(`${rel}: ${lines} lines (limit ${fail})`);
      else if (lines > allowed) {
        failures.push(`${rel}: ${lines} lines, grew past its baseline ${allowed}`);
        next[rel] = allowed;
      } else {
        if (lines < allowed) stale.push(`${rel}: baseline ${allowed}, now ${lines}`);
        next[rel] = lines;
      }
    } else if (lines > warn) warnings.push(`${rel}: ${lines} lines (warn > ${warn})`);
  }
  for (const [rel, allowed] of Object.entries(baseline)) {
    if (next[rel] !== undefined) continue;
    const now = files.get(rel);
    stale.push(`${rel}: baseline ${allowed}, now ${now ? `${now.lines} (under the limit)` : "gone or exempt"}`);
  }

  if (args.includes("--update")) {
    writeFileSync(BASELINE, `${JSON.stringify(next, null, 2)}\n`);
    console.log(`check-sizes: wrote ${relative(ROOT, BASELINE)} (${Object.keys(next).length} entries)`);
    stale.length = 0;
  }

  const baselined = Object.keys(next).length;
  console.log(`check-sizes: ${files.size} files, ${baselined} baselined offenders, ${warnings.length} warnings`);
  if (args.includes("--verbose")) {
    for (const w of warnings) console.log(`  warn  ${w}`);
    for (const rel of Object.keys(next)) console.log(`  base  ${rel}: ${files.get(rel).lines} (baseline ${baseline[rel]})`);
  }
  for (const s of stale) console.error(`  stale ${s}`);
  for (const f of failures) console.error(`  FAIL  ${f}`);
  if (stale.length) console.error("check-sizes: the baseline can shrink; run `node scripts/check-sizes.mjs --update`.");
  if (failures.length) console.error("check-sizes: split the file, or add `size-exempt: <reason>` in its first 3 lines.");
  process.exitCode = failures.length || stale.length ? 1 : 0;
}

main(process.argv.slice(2));
