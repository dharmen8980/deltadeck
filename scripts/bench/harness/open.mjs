// node open.mjs <baseUrl> <plan.json> <outPrefix> [--profile]
// Drives the real UI: clicks files in the tree, measures click -> needle visible -> DOM quiet,
// records every resource (api + static chunks) with timings via the Resource Timing API.
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
// playwright-core resolves from this harness's repo (desktop/), not from REPO (the code under test, maybe an old
// checkout), unless PLAYWRIGHT_FROM names another package.json.
const HARNESS_REPO = path.resolve(import.meta.dirname, "../../..");
const require = createRequire(process.env.PLAYWRIGHT_FROM || path.join(HARNESS_REPO, "desktop/package.json"));
const { chromium } = require("playwright-core");
const M = path.dirname(new URL(import.meta.url).pathname);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const [base, planFile, outPrefix, ...flags] = process.argv.slice(2);
const PROFILE = flags.includes("--profile");
const plan = JSON.parse(fs.readFileSync(planFile, "utf8"));
const udd = path.join(path.dirname(outPrefix), `chrome-${path.basename(outPrefix)}`);
fs.rmSync(udd, { recursive: true, force: true });
const ctx = await chromium.launchPersistentContext(udd, { channel: "chrome", headless: true, viewport: { width: 1400, height: 900 } });
const page = ctx.pages()[0] ?? (await ctx.newPage());
const cdp = await ctx.newCDPSession(page);
let inflight = 0;
const live = new Set();
page.on("request", (r) => { if (r.url().includes("/api/") && !r.url().includes("/api/events")) { inflight++; live.add(r); } });
const done = (r) => { if (live.delete(r)) inflight--; };
page.on("requestfinished", done);
page.on("requestfailed", done);

await page.addInitScript(() => {
  performance.setResourceTimingBufferSize(100000);
  window.__m = { t0: 0, found: 0, lastMut: 0, firstColor: 0, needle: "", sel: "" };
  const arm = () => {
    const main = document.querySelector("main");
    if (!main) return setTimeout(arm, 50);
    new MutationObserver(() => { window.__m.lastMut = performance.now(); }).observe(main, { subtree: true, childList: true, characterData: true, attributes: true });
    const loop = () => {
      const m = window.__m;
      if (m.t0 && !m.found && m.needle && main.textContent.includes(m.needle)) m.found = performance.now();
      if (m.t0 && !m.firstColor && main.querySelector("pre.shiki .line span[style*='color'], pre.shiki .line span[style*='--shiki-']")) m.firstColor = performance.now();
      requestAnimationFrame(loop);
    };
    loop();
  };
  arm();
  document.addEventListener("pointerdown", () => { const m = window.__m; m.t0 = performance.now(); m.found = 0; m.firstColor = 0; }, true);
});

await page.goto(base, { waitUntil: "load" });
await page.waitForSelector("[data-path]", { timeout: 30000 });
await sleep(2500);

async function ensureVisible(p) {
  const parts = p.split("/");
  for (let i = 1; i < parts.length; i++) {
    const dir = parts.slice(0, i).join("/");
    const file = page.locator(`[data-tree-main] [data-path="${p}"], [data-path="${p}"]`).first();
    if (await file.isVisible().catch(() => false)) return;
    const d = page.locator(`[data-dir="${dir}"]`).first();
    const expanded = await d.getAttribute("aria-expanded").catch(() => null);
    const childVisible = await page.locator(`[data-dir^="${dir}/"], [data-path^="${dir}/"]`).first().isVisible().catch(() => false);
    if (!childVisible || expanded === "false") { await d.click(); await sleep(150); }
  }
}

async function waitQuiet(quietMs = 1000, maxMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < maxMs) {
    const st = await page.evaluate(() => ({ now: performance.now(), ...window.__m }));
    if (inflight === 0 && st.found && st.now - st.lastMut > quietMs) return st;
    await sleep(50);
  }
  return await page.evaluate(() => ({ now: performance.now(), timedOut: true, ...window.__m }));
}

async function collect(t0) {
  return page.evaluate((t0) => performance.getEntriesByType("resource").filter((e) => e.startTime >= t0 - 5).map((e) => ({
    url: e.name.replace(location.origin, ""), start: +(e.startTime - t0).toFixed(1), end: +(e.responseEnd - t0).toFixed(1),
    dur: +e.duration.toFixed(1), ttfb: +(e.responseStart - e.requestStart).toFixed(1), size: e.encodedBodySize, xfer: e.transferSize,
    type: e.initiatorType,
  })).filter((r) => !r.url.includes("/api/events")), t0);
}

let profiling = false;
if (PROFILE) { await cdp.send("Profiler.enable"); await cdp.send("Profiler.setSamplingInterval", { interval: 200 }); }

async function openOne(item, label) {
  await ensureVisible(item.path);
  await page.evaluate((n) => { window.__m.needle = n; }, item.needle);
  if (PROFILE) await cdp.send("Profiler.start");
  const sel = `[data-path="${item.path}"]`;
  await page.locator(sel).first().click();
  const st = await waitQuiet(item.quiet ?? 1000);
  let prof = null;
  if (PROFILE) { prof = (await cdp.send("Profiler.stop")).profile; }
  const res = await collect(st.t0);
  const out = {
    label, path: item.path,
    firstContent: st.found ? +(st.found - st.t0).toFixed(1) : null,
    firstColor: st.firstColor ? +(st.firstColor - st.t0).toFixed(1) : null,
    lastMut: +(st.lastMut - st.t0).toFixed(1), timedOut: !!st.timedOut,
    api: res.filter((r) => r.url.startsWith("/api/")), static: res.filter((r) => !r.url.startsWith("/api/")),
  };
  if (prof) { fs.writeFileSync(`${outPrefix}-${label}-${item.path.replace(/\W+/g, "_")}.cpuprofile`, JSON.stringify(prof)); }
  // reset needle so the rAF loop stops checking
  await page.evaluate(() => { window.__m.t0 = 0; });
  return out;
}

const results = [];
for (const item of plan.files) results.push(await openOne(item, "cold"));
for (const item of plan.files) results.push(await openOne(item, "warm"));

// back: history.back() through the warm visits (newest first), each lands on a file seen before
if (flags.includes("--back")) {
  const files = plan.files;
  for (let i = files.length - 2; i >= 0; i--) {
    const item = files[i];
    await page.evaluate((n) => { const m = window.__m; m.needle = n; m.t0 = performance.now(); m.found = 0; m.firstColor = 0; history.back(); }, item.needle);
    const st = await waitQuiet(item.quiet ?? 1000);
    const res = await collect(st.t0);
    results.push({ label: "back", path: item.path,
      firstContent: st.found ? +(st.found - st.t0).toFixed(1) : null,
      firstColor: st.firstColor ? +(st.firstColor - st.t0).toFixed(1) : null,
      lastMut: +(st.lastMut - st.t0).toFixed(1), timedOut: !!st.timedOut,
      api: res.filter((r) => r.url.startsWith("/api/")), static: res.filter((r) => !r.url.startsWith("/api/")) });
    await page.evaluate(() => { window.__m.t0 = 0; });
  }
}

// rapid: click 10 files 120ms apart, measure until the last is quiet
if (plan.rapid) {
  for (const p of plan.rapid) await ensureVisible(p.path);
  const t0 = await page.evaluate(() => performance.now());
  const last = plan.rapid[plan.rapid.length - 1];
  for (let i = 0; i < plan.rapid.length; i++) {
    const p = plan.rapid[i];
    if (i === plan.rapid.length - 1) await page.evaluate((n) => { window.__m.needle = n; }, last.needle);
    await page.locator(`[data-path="${p.path}"]`).first().click();
    await sleep(plan.rapidGap ?? 120);
  }
  const st = await waitQuiet(1000);
  const res = await collect(t0);
  results.push({ label: "rapid", clicks: plan.rapid.length, gap: plan.rapidGap ?? 120,
    lastFirstContent: +(st.found - st.t0).toFixed(1), sinceFirstClickToLastQuiet: +(st.lastMut - t0).toFixed(1),
    api: res.filter((r) => r.url.startsWith("/api/")) });
}
fs.writeFileSync(`${outPrefix}.json`, JSON.stringify(results, null, 1));
for (const r of results) {
  if (r.label === "rapid") { console.log(`RAPID clicks=${r.clicks} lastFirst=${r.lastFirstContent} total=${r.sinceFirstClickToLastQuiet} api=${r.api.length}`); continue; }
  console.log(`${r.label.padEnd(5)} ${r.path.padEnd(40)} first=${r.firstContent} color=${r.firstColor} quiet=${r.lastMut} api=${r.api.length} static=${r.static.length}${r.timedOut ? " TIMEOUT" : ""}`);
}
await ctx.close();
