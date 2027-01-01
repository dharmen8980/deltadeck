// Rendering mermaid diagrams: the library loads on first use (its own chunk), renders run one at
// a time (mermaid keeps global state), and results are cached by theme and source.
// No "@/" imports.

import { errorMessage } from "../api/http.ts";
import { LruCache } from "../files/cache/lru-cache.ts";
import { MERMAID_CACHE_CHARS, MERMAID_CACHE_ENTRIES } from "./constants.ts";
import { scrubSvg, stripExternalImages } from "./mermaid-sanitize.ts";

type MermaidApi = typeof import("mermaid").default;

let mermaidPromise: Promise<MermaidApi> | null = null;
let counter = 0;
/** Render ids are the time in base 36 plus a counter. */
const ID_RADIX = 36;
// mermaid keeps global state (config, a scratch element per render), so renders are serialised.
let queue: Promise<unknown> = Promise.resolve();

function loadMermaid(): Promise<MermaidApi> {
  if (!mermaidPromise) {
    mermaidPromise = import("mermaid").then((m) => m.default);
    mermaidPromise.catch(() => {
      mermaidPromise = null;
    });
  }
  return mermaidPromise;
}

const MERMAID_FENCE = /^[ \t]{0,3}(?:`{3,}|~{3,})[ \t]*mermaid\b/im;

/** Starts loading mermaid when a markdown text has a diagram (as soon as the text is fetched). */
export function preloadMermaidFor(markdown: string): void {
  if (MERMAID_FENCE.test(markdown)) loadMermaid().catch(() => undefined);
}

export type Rendered = { svg: string; blocked: string[] };

/** Rendered diagrams by theme and source: one shown again (Back, a theme switch back) draws at once. */
const rendered = new LruCache<string, Rendered>(MERMAID_CACHE_ENTRIES, MERMAID_CACHE_CHARS, (r) => r.svg.length);

/** A diagram rendered before, by `l:` / `d:` (light / dark) and source. */
export function cachedRender(key: string): Rendered | undefined {
  return rendered.get(key);
}

export function renderMermaid(raw: string, dark: boolean): Promise<Rendered> {
  const cacheKey = `${dark ? "d" : "l"}:${raw}`;
  const hit = rendered.get(cacheKey);
  if (hit) return Promise.resolve(hit);
  const job = queue.then(async () => {
    const mermaid = await loadMermaid();
    mermaid.initialize({
      startOnLoad: false,
      securityLevel: "strict",
      theme: dark ? "dark" : "default",
      fontFamily: "ui-sans-serif, system-ui, -apple-system, sans-serif",
    });
    const { source, blocked } = stripExternalImages(raw);
    const id = `mermaid-${Date.now().toString(ID_RADIX)}-${counter++}`;
    try {
      const { svg } = await mermaid.render(id, source);
      const out = { svg: scrubSvg(svg, blocked), blocked };
      rendered.set(cacheKey, out);
      return out;
    } catch (e) {
      const msg = errorMessage(e) || "Unknown mermaid error";
      if (blocked.length || /cannot be decoded|image/i.test(msg)) {
        throw new Error(
          `${msg}${blocked.length ? `\n(external images were blocked: ${Array.from(new Set(blocked)).join(", ")})` : "\n(an external image may have been blocked)"}`,
        );
      }
      throw e;
    } finally {
      // On failure mermaid can leave its scratch container behind.
      document.getElementById(id)?.remove();
      document.getElementById(`d${id}`)?.remove();
    }
  });
  queue = job.catch(() => undefined);
  return job;
}


const unquote = (t: string) => t.trim().replace(/^(["'])(.*)\1$/, "$2").trim();

/** Title of a diagram: front-matter `title:`, `accTitle:`, or a `title ...` line (gantt, pie, ...). */
export function diagramTitle(source: string): string {
  const fm = /^\s*---[ \t]*\r?\n([\s\S]*?)\r?\n[ \t]*---/.exec(source);
  const fmTitle = fm ? /^\s*title\s*:\s*(.+?)\s*$/m.exec(fm[1]) : null;
  if (fmTitle) return unquote(fmTitle[1]);
  const body = fm ? source.slice(fm[0].length) : source;
  const m = /^\s*accTitle\s*:\s*(.+?)\s*$/m.exec(body) ?? /^\s*(?:pie\s+)?title\s+(.+?)\s*$/m.exec(body);
  return m ? unquote(m[1]) : "";
}
