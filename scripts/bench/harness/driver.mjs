// node driver.mjs web <baseUrl> <serverPid> <phase>      phase: repo | big
// node driver.mjs electron <profileDir> <phase>
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
// playwright-core resolves from this harness's repo (desktop/), not from REPO (the code under test, maybe an old
// checkout), unless PLAYWRIGHT_FROM names another package.json.
const HARNESS_REPO = path.resolve(import.meta.dirname, "../../..");
const require = createRequire(process.env.PLAYWRIGHT_FROM || path.join(HARNESS_REPO, "desktop/package.json"));
// REPO (exported by run.sh): the code under test, used only by electron mode. ROOT: the folder the "repo" server serves.
const REPO = process.env.REPO || HARNESS_REPO;
const ROOT = process.env.BENCH_ROOT_REPO || REPO;
const { chromium, _electron } = require("playwright-core");
const M = path.dirname(new URL(import.meta.url).pathname);
const OUT = process.env.OUT || M;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const [mode, a1, a2, a3] = process.argv.slice(2);
const phase = mode === "web" ? a3 : a2;
const log = (m) => console.log(`[${new Date().toISOString().slice(11, 19)}] ${m}`);

let page, base, pidsFn, cdp, closeAll, tag;
if (mode === "web") {
  base = a1; const serverPid = a2;
  const udd = path.join(OUT, `chrome-profile-${phase}`);
  fs.rmSync(udd, { recursive: true, force: true });
  const ctx = await chromium.launchPersistentContext(udd, process.env.HEADED ? { channel: "chrome", headless: false, viewport: null, args: ["--window-size=1280,1347", "--window-position=0,30"] } : { channel: "chrome", headless: true, viewport: { width: 1400, height: 900 } });
  page = ctx.pages()[0] ?? await ctx.newPage();
  tag = process.env.HEADED ? "web-headed" : "web";
  pidsFn = async () => {
    const out = execFileSync("ps", ["-axo", "pid=,command="], { encoding: "utf8" }).split("\n").filter((l) => l.includes(udd));
    const by = (re) => out.filter((l) => re.test(l)).map((l) => l.trim().split(/\s+/)[0]);
    const renderers = by(/--type=renderer/), gpu = by(/--type=gpu-process/), util = by(/--type=utility/);
    const browserP = out.filter((l) => !/--type=/.test(l)).map((l) => l.trim().split(/\s+/)[0]);
    return { server: [serverPid], tab_renderer: renderers, chrome_gpu: gpu, chrome_utility: util, chrome_browser: browserP };
  };
  cdp = await ctx.newCDPSession(page);
  closeAll = () => ctx.close();
} else {
  const profile = a1;
  const app = await _electron.launch({
    executablePath: path.join(REPO, "desktop/node_modules/electron/dist/Electron.app/Contents/MacOS/Electron"),
    args: [path.join(REPO, "desktop")],
    cwd: path.join(REPO, "desktop"),
    env: { ...process.env, DELTADECK_E2E: "1", DELTADECK_USER_DATA_DIR: profile },
  });
  page = await app.firstWindow();
  await page.waitForURL(/127\.0\.0\.1/, { timeout: 60000 });
  base = new URL(page.url()).origin;
  tag = "electron-dev";
  const port = new URL(base).port;
  pidsFn = async () => {
    const metrics = await app.evaluate(({ app }) => app.getAppMetrics().map((m) => ({ pid: m.pid, type: m.type, name: m.name, serviceName: m.serviceName })));
    const g = { main: [], renderer: [], gpu: [], utility: [] };
    for (const m of metrics) {
      if (m.type === "Browser") g.main.push(m.pid);
      else if (m.type === "Tab") g.renderer.push(m.pid);
      else if (m.type === "GPU") g.gpu.push(m.pid);
      else g.utility.push(m.pid);
    }
    let sp = [];
    try { sp = execFileSync("pgrep", ["-f", `deltadeck.*--port ${port}`], { encoding: "utf8" }).split("\n").filter(Boolean); } catch {}
    // uv wrapper vs python: keep both, label separately
    const py = [], uvw = [];
    for (const p of sp) { const c = execFileSync("ps", ["-o", "command=", "-p", p], { encoding: "utf8" }); (c.startsWith("uv ") || c.includes("/uv ") ? uvw : py).push(p); }
    return { server: py, uv_wrapper: uvw, ...g };
  };
  cdp = await page.context().newCDPSession(page);
  closeAll = () => app.close();
}
await cdp.send("Performance.enable");

async function jsHeap() {
  const { metrics } = await cdp.send("Performance.getMetrics");
  const m = Object.fromEntries(metrics.map((x) => [x.name, x.value]));
  return { used: +(m.JSHeapUsedSize / 2 ** 20).toFixed(1), total: +(m.JSHeapTotalSize / 2 ** 20).toFixed(1), nodes: m.Nodes, listeners: m.JSEventListeners };
}
async function measure(label, { gc = false } = {}) {
  if (gc) { await cdp.send("HeapProfiler.collectGarbage"); await sleep(1500); }
  const pids = await pidsFn();
  const args = Object.entries(pids).filter(([, v]) => v.length).map(([k, v]) => `${k}=${v.join(",")}`);
  const heap = await jsHeap();
  const out = execFileSync("python3", [path.join(M, "mem.py"), `${tag}:${phase}:${label}`, ...args], { encoding: "utf8" });
  process.stdout.write(out.trim() + `  | JS heap used ${heap.used} / total ${heap.total} MB, DOM nodes ${heap.nodes}\n`);
  fs.appendFileSync(path.join(OUT, "heap.jsonl"), JSON.stringify({ label: `${tag}:${phase}:${label}`, heap }) + "\n");
}
async function waitIndex() {
  for (let i = 0; i < 300; i++) {
    const d = await page.evaluate(async () => (await fetch("/api/search?q=zzqqxx&limit=1")).json()).catch(() => null);
    if (d && d.indexing === false) { log(`index done: ${d.indexed_files}/${d.indexable_files}`); return; }
    await sleep(1000);
  }
  log("index wait timed out");
}
async function go(p) {
  // in-app navigation (no reload): push the URL and let the app's popstate handler pick it up
  await page.evaluate((href) => { history.pushState(history.state, "", href); dispatchEvent(new PopStateEvent("popstate", { state: history.state })); }, `/?p=${encodeURIComponent(p)}`);
}
async function settle(ms = 6000) { await page.waitForLoadState("networkidle").catch(() => {}); await sleep(ms); }

if (mode === "web") await page.goto(base + "/");
await page.waitForSelector("text=/./", { timeout: 30000 });
await waitIndex();

if (phase === "repo") {
  await settle(10000);
  await measure("S1-idle");
  await measure("S1-idle-gc", { gc: true });

  await go("web/package-lock.json");
  await page.waitForFunction(() => document.body.innerText.includes("lockfileVersion"), null, { timeout: 30000 });
  await settle();
  await measure("S2a-package-lock-viewer");
  await page.getByRole("button", { name: /^Edit$/ }).first().click();
  await page.waitForSelector(".cm-editor", { timeout: 30000 });
  await settle();
  await measure("S2b-package-lock-editor");
  await page.getByRole("button", { name: /Done/ }).first().click().catch((e) => log("done btn: " + e.message));
  await settle(2000);

  await go("server/deltadeck/hiding.py");
  await page.waitForFunction(() => document.body.innerText.includes("Per-folder hidden-file"), null, { timeout: 30000 });
  await settle();
  await measure("S2c-hiding.py-viewer");
  await page.getByRole("button", { name: /^Edit$/ }).first().click();
  await page.waitForSelector(".cm-editor", { timeout: 30000 });
  await settle();
  await measure("S2d-hiding.py-editor");
  await page.getByRole("button", { name: /Done/ }).first().click().catch((e) => log("done btn: " + e.message));
  await settle(2000);

  // S5: ~2 minutes of navigation
  const files = ["README.md", "server/deltadeck/app.py", "web/src/components/app-shell.tsx", "web/package-lock.json",
    "server/deltadeck/search.py", "desktop/src/main.ts", "web/src/hooks/use-route.ts", "server/deltadeck/hiding.py",
    "web/package.json", "LICENSE", "web/src/components/file-header.tsx", "server/deltadeck/edit.py"];
  const docs = execFileSync("bash", ["-c", "git ls-files '*.md' | grep -v node_modules | head -15"], { cwd: ROOT, encoding: "utf8" }).split("\n").filter(Boolean);
  const all = [...files, ...docs];
  const t0 = Date.now(); let n = 0;
  while (Date.now() - t0 < 120000) {
    const f = all[n % all.length]; n++;
    await go(f); await sleep(1200);
    if (n % 7 === 0) {
      const b = page.getByRole("button", { name: /^Edit$/ }).first();
      if (await b.isVisible().catch(() => false)) { await b.click().catch(() => {}); await sleep(1500); await page.getByRole("button", { name: /Done/ }).first().click().catch(() => {}); await sleep(500); }
    }
    if (n % 5 === 0) await page.evaluate(async () => { await fetch("/api/search?q=memory&limit=50"); await fetch("/api/search?q=render&limit=50"); });
    if (n === 40) await measure("S5-mid-navigation");
  }
  log(`navigated ${n} times`);
  await go("README.md");
  await settle(10000);
  await measure("S5-after-2min-README");
  await measure("S5-after-2min-README-gc", { gc: true });
} else if (phase === "headed") {
  await settle(10000);
  await measure("S1-idle-headed");
  await go("server/deltadeck/hiding.py");
  await page.waitForFunction(() => document.body.innerText.includes("Per-folder hidden-file"), null, { timeout: 30000 });
  await settle();
  await measure("S2c-hiding.py-viewer-headed");
} else if (phase === "leak") {
  await settle(5000);
  await measure("L0-idle-gc", { gc: true });
  const files = ["README.md", "server/deltadeck/app.py", "web/src/components/app-shell.tsx", "web/package-lock.json",
    "server/deltadeck/search.py", "desktop/src/main.ts", "web/src/hooks/use-route.ts", "server/deltadeck/hiding.py",
    "web/package.json", "LICENSE", "web/src/components/file-header.tsx", "server/deltadeck/edit.py", "AGENTS.md", "web/README.md", "server/deltadeck/readers.py"];
  for (let c = 1; c <= 5; c++) {
    for (const f of files) { await go(f); await sleep(1200); }
    for (const f of files.slice(0, 4)) { await go(f); await sleep(800); const b = page.getByRole("button", { name: /^Edit$/ }).first(); if (await b.isVisible().catch(() => false)) { await b.click().catch(() => {}); await sleep(1200); await page.getByRole("button", { name: /Done/ }).first().click().catch(() => {}); await sleep(400); } }
    await go("README.md"); await settle(4000);
    await measure(`L${c}-cycle-gc`, { gc: true });
  }
} else if (phase === "big") {
  await settle(10000);
  await measure("S4-big-idle");
  await measure("S4-big-idle-gc", { gc: true });
  // expand a few folders by navigating into them / files
  await go("pkg05/mod03/note00.md"); await settle(3000);
  await measure("S4-big-file-open");

  await go("data/orders-25k.csv");
  await page.waitForSelector("nav[aria-label='Table pages']", { timeout: 30000 });
  await settle(3000);
  await measure("S3-csv-first-page");
  log("pager0: " + await page.locator("nav[aria-label='Table pages'] span[aria-live]").innerText().catch(() => "?"));
  await page.screenshot({ path: path.join(OUT, `csv-${tag}.png`) });
  for (let i = 0; i < 5; i++) { await page.getByRole("button", { name: "Next page" }).click({ timeout: 10000 }).catch((e) => log("next fail")); await sleep(800); }
  const input = page.getByPlaceholder("Go to row");
  await input.fill("24000"); await input.press("Enter");
  await sleep(1500);
  for (const r of ["12000", "20000", "24900"]) { await input.fill(r); await input.press("Enter"); await sleep(1500); }
  await settle(4000);
  log("pager: " + await page.locator("nav[aria-label='Table pages'] span[aria-live]").innerText());
  await measure("S3-csv-deep-page");
  await go("data/sales-3500.xlsx");
  await sleep(3000);
  await settle(3000);
  await measure("S3b-xlsx-open");
  await go("pkg00/mod00/note00.md"); await settle(8000);
  await measure("S3-after-leaving-tables");
  await measure("S3-after-leaving-tables-gc", { gc: true });
}
await closeAll();
