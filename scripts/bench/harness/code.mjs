// node drive.mjs <baseUrl> <tag>
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
// playwright-core resolves from this harness's repo (desktop/), not from REPO (the code under test, maybe an old
// checkout), unless PLAYWRIGHT_FROM names another package.json.
const HARNESS_REPO = path.resolve(import.meta.dirname, "../../..");
const require = createRequire(process.env.PLAYWRIGHT_FROM || path.join(HARNESS_REPO, "desktop/package.json"));
const { chromium } = require("playwright-core");
const M = path.dirname(new URL(import.meta.url).pathname);
const MEM = path.join(M, "mem.py");
const OUT = process.env.OUT || M;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const [base, tag, only] = process.argv.slice(2);
const udd = path.join(OUT, `chrome-code-${tag}`);
fs.rmSync(udd, { recursive: true, force: true });
const ctx = await chromium.launchPersistentContext(udd, { channel: "chrome", headless: true, viewport: { width: 1400, height: 900 } });
const page = ctx.pages()[0] ?? (await ctx.newPage());
const cdp = await ctx.newCDPSession(page);
await cdp.send("Performance.enable");
const renderers = () =>
  execFileSync("ps", ["-axo", "pid=,command="], { encoding: "utf8" })
    .split("\n")
    .filter((l) => l.includes(udd) && /--type=renderer/.test(l))
    .map((l) => l.trim().split(/\s+/)[0]);
async function measure(label) {
  await cdp.send("HeapProfiler.collectGarbage");
  await sleep(1500);
  const { metrics } = await cdp.send("Performance.getMetrics");
  const m = Object.fromEntries(metrics.map((x) => [x.name, x.value]));
  const out = execFileSync("python3", [MEM, `code-${tag}:${label}`, `tab_renderer=${renderers().join(",")}`], { encoding: "utf8" });
  const fp = /tab_renderer: fp (\d+)/.exec(out)?.[1];
  const r = { label, renderer_fp_mb: Number(fp), js_heap_mb: +(m.JSHeapUsedSize / 2 ** 20).toFixed(1), dom_nodes: m.Nodes };
  console.log(JSON.stringify(r));
  fs.appendFileSync(path.join(OUT, "code-results.jsonl"), JSON.stringify({ tag, ...r }) + "\n");
}
async function go(p) {
  await page.evaluate((href) => {
    history.pushState(history.state, "", href);
    dispatchEvent(new PopStateEvent("popstate", { state: history.state }));
  }, `/?p=${encodeURIComponent(p)}`);
}
await page.goto(base + "/?p=README.md");
await page.waitForSelector("text=/./", { timeout: 30000 });
await sleep(4000);
await measure("idle");
if (only) {
  await go(only);
  if (only.endsWith(".json")) {
    await sleep(3000);
    await page.getByRole("tab", { name: /source/i }).first().click();
    await page.waitForSelector(".code-lines .line[data-line]", { timeout: 30000 });
  } else await page.waitForSelector(".code-lines pre.shiki-themes", { timeout: 30000 });
  await sleep(4000);
  await measure(only + " (fresh tab)");
  await ctx.close();
  process.exit(0);
}
// time to first paint of the 5k-line file (fresh in-app navigation), then to highlighted
const ttfp = await page.evaluate(async (href) => {
  const lt = [];
  const po = new PerformanceObserver((l) => l.getEntries().forEach((e) => lt.push(e.duration)));
  try { po.observe({ type: "longtask", buffered: false }); } catch {}
  const t0 = performance.now();
  history.pushState(history.state, "", href);
  dispatchEvent(new PopStateEvent("popstate", { state: history.state }));
  const frame = () => new Promise((r) => requestAnimationFrame(() => r()));
  let first = null, hl = null;
  while (performance.now() - t0 < 30000) {
    await frame();
    const l = document.querySelector('.code-lines .line[data-line="3"]');
    if (first === null && l && l.textContent.length > 0) first = performance.now() - t0;
    if (first !== null && document.querySelector(".code-lines pre.shiki-themes .line span[style]")) { hl = performance.now() - t0; break; }
  }
  await new Promise((r) => setTimeout(r, 500));
  po.disconnect();
  return { first_paint_ms: Math.round(first), highlighted_ms: Math.round(hl), longest_task_ms: Math.round(Math.max(0, ...lt)), long_tasks_total_ms: Math.round(lt.reduce((a, b) => a + b, 0)) };
}, "/?p=" + encodeURIComponent("gen/big5000.py"));
console.log(JSON.stringify({ ttfp }));
fs.appendFileSync(path.join(OUT, "code-results.jsonl"), JSON.stringify({ tag, ttfp }) + "\n");
await go("README.md");
await sleep(2000);
for (const f of ["server/deltadeck/hiding.py", "web/package-lock.json", "gen/big5000.py"]) {
  await go(f);
  if (f.endsWith(".json")) {
    await sleep(3000);
    await page.getByRole("tab", { name: /source/i }).first().click();
    await page.waitForSelector(".code-lines .line[data-line]", { timeout: 30000 });
  } else await page.waitForSelector(".code-lines pre.shiki-themes", { timeout: 30000 });
  await sleep(4000);
  await measure(f);
  await go("README.md");
  await sleep(2500);
}
await ctx.close();
