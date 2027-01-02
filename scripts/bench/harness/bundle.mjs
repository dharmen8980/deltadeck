// node bundle.mjs <baseUrl> <out.json> [codePath]  -> JS/CSS bytes fetched on first page load and on the first code open
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
// playwright-core resolves from this harness's repo (desktop/), not from REPO (the code under test, maybe an old
// checkout), unless PLAYWRIGHT_FROM names another package.json.
const HARNESS_REPO = path.resolve(import.meta.dirname, "../../..");
const require = createRequire(process.env.PLAYWRIGHT_FROM || path.join(HARNESS_REPO, "desktop/package.json"));
const { chromium } = require("playwright-core");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const [base, outFile, codePath = "server/deltadeck/hiding.py"] = process.argv.slice(2);
const udd = path.join(path.dirname(outFile), "chrome-bundle");
fs.rmSync(udd, { recursive: true, force: true });
const ctx = await chromium.launchPersistentContext(udd, { channel: "chrome", headless: true, viewport: { width: 1400, height: 900 } });
const page = ctx.pages()[0] ?? (await ctx.newPage());
await page.addInitScript(() => performance.setResourceTimingBufferSize(100000));
const entries = () => page.evaluate(() => performance.getEntriesByType("resource").map((e) => ({
  url: e.name.replace(location.origin, ""), enc: e.encodedBodySize, dec: e.decodedBodySize, xfer: e.transferSize })));
const sum = (list, re) => { const l = list.filter((e) => re.test(e.url.split("?")[0])); return { count: l.length, encoded: l.reduce((a, e) => a + e.enc, 0), decoded: l.reduce((a, e) => a + e.dec, 0) }; };
await page.goto(base + "/", { waitUntil: "load" });
await page.waitForSelector("[data-path]", { timeout: 30000 });
await sleep(3000);
const first = await entries();
const seen = new Set(first.map((e) => e.url));
await page.evaluate((href) => { history.pushState(history.state, "", href); dispatchEvent(new PopStateEvent("popstate", { state: history.state })); }, `/?p=${encodeURIComponent(codePath)}`);
await page.waitForSelector("pre.shiki .line span[style]", { timeout: 30000 });
await sleep(3000);
const after = (await entries()).filter((e) => !seen.has(e.url));
const out = {
  firstLoad: { js: sum(first, /\.js$/), css: sum(first, /\.css$/), fonts: sum(first, /\.(woff2?|ttf)$/) },
  firstCodeOpen: { codePath, js: sum(after, /\.js$/), css: sum(after, /\.css$/), jsFiles: after.filter((e) => /\.js$/.test(e.url.split("?")[0])).map((e) => [e.url, e.dec]) },
};
fs.writeFileSync(outFile, JSON.stringify(out, null, 1));
console.log(JSON.stringify({ firstLoad: out.firstLoad, firstCodeOpen: { js: out.firstCodeOpen.js, css: out.firstCodeOpen.css } }));
await ctx.close();
