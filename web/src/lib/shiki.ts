// Fine-grained shiki bundle: core + JavaScript regex engine (no WASM, so no
// 'wasm-unsafe-eval' in the CSP) + only the grammars we need.
import type { GrammarState, HighlighterCore, ShikiTransformer } from "shiki/core";
import { idle } from "@/lib/after-paint";
import { COLOR_REPLACEMENTS, shikiThemes, type CodeTheme, type ColorScheme, type ShikiThemeName } from "@/lib/code-theme";
import { codeThemePref } from "@/lib/code-theme-pref";
import type { LineSpan } from "@/lib/code-window";
import { nextChunkLines, planHighlight, SLICE_MS } from "@/lib/highlight-plan";
import { DARK_PLUS_SEMANTIC, LIGHT_PLUS_SEMANTIC, recolorLines, SEMANTIC_LANGS } from "@/lib/semantic-tokens";
import { isDockerfile, isHtmlJinja, languageFor, LANGUAGES, type ShikiLang } from "@/lib/languages";
import { LruCache } from "@/lib/render-cache";

export type { ColorScheme, ShikiLang };

const EXT_LANG: Record<string, ShikiLang> = Object.fromEntries(
  Object.entries(LANGUAGES).flatMap(([ext, row]) => (row.shiki ? [[ext, row.shiki]] : [])),
);

const FENCE_ALIASES: Record<string, ShikiLang> = {
  ...EXT_LANG,
  python: "python",
  python3: "python",
  shell: "shellscript",
  shellscript: "shellscript",
  console: "shellscript",
  jsonc: "json",
  json5: "json",
  typescript: "typescript",
  javascript: "javascript",
  jsx: "javascript",
  dockerfile: "dockerfile",
  docker: "dockerfile",
  htm: "html",
  xml: "html",
  toml: "toml",
  "jinja-html": "jinja-html",
  "html+jinja": "jinja-html",
};

export function langForFile(name: string, ext: string): ShikiLang | null {
  if (isHtmlJinja(name)) return "jinja-html";
  // A known extension wins (Dockerfile.py is python), as in the server's kind_of.
  return languageFor(ext)?.shiki ?? (isDockerfile(name) ? "dockerfile" : null);
}

export function langForFence(lang: string): ShikiLang | null {
  return FENCE_ALIASES[lang.toLowerCase()] ?? null;
}

let highlighterPromise: Promise<HighlighterCore> | null = null;

function getHighlighter(): Promise<HighlighterCore> {
  if (!highlighterPromise) {
    highlighterPromise = (async () => {
      const [{ createHighlighterCore }, { createJavaScriptRegexEngine }] = await Promise.all([
        import("shiki/core"),
        import("shiki/engine/javascript"),
      ]);
      return createHighlighterCore({
        themes: [], // loaded per code theme option and colour scheme (ensureTheme)
        langs: [], // loaded per language (ensureLang)
        engine: createJavaScriptRegexEngine({ forgiving: true }),
      });
    })();
    highlighterPromise.catch(() => {
      highlighterPromise = null;
    });
  }
  return highlighterPromise;
}

// Each grammar is its own chunk, fetched when a text in it is first highlighted (or warmed,
// warmHighlighter). @shikijs/langs-precompiled would also skip the regex translation, but its
// 4.5.0 grammars tokenize differently (a Python docstring runs to the end of the file), so the
// grammars are translated at runtime by the JavaScript engine, as before.
const LANG_IMPORTS: Record<ShikiLang, () => Promise<unknown>> = {
  python: () => import("shiki/langs/python.mjs"),
  shellscript: () => import("shiki/langs/shellscript.mjs"),
  json: () => import("shiki/langs/json.mjs"),
  yaml: () => import("shiki/langs/yaml.mjs"),
  toml: () => import("shiki/langs/toml.mjs"),
  typescript: () => import("shiki/langs/typescript.mjs"),
  javascript: () => import("shiki/langs/javascript.mjs"),
  tsx: () => import("shiki/langs/tsx.mjs"),
  sql: () => import("shiki/langs/sql.mjs"),
  ini: () => import("shiki/langs/ini.mjs"),
  html: () => import("shiki/langs/html.mjs"), // with javascript and css
  css: () => import("shiki/langs/css.mjs"),
  dockerfile: () => import("shiki/langs/dockerfile.mjs"),
  jinja: () => import("shiki/langs/jinja.mjs"), // with jinja-html
  "jinja-html": () => import("shiki/langs/jinja-html.mjs"), // with html
  markdown: () => import("shiki/langs/markdown.mjs"),
};
const langLoads = new Map<ShikiLang, Promise<void>>();

function ensureLang(hl: HighlighterCore, lang: ShikiLang): Promise<void> {
  let p = langLoads.get(lang);
  if (!p) {
    p = hl.getLoadedLanguages().includes(lang)
      ? Promise.resolve()
      : hl.loadLanguage(LANG_IMPORTS[lang]() as Parameters<HighlighterCore["loadLanguage"]>[0]);
    p.catch(() => langLoads.delete(lang));
    langLoads.set(lang, p);
  }
  return p;
}

const FENCE_OPEN = /^[ \t]{0,3}(?:`{3,}|~{3,})[ \t]*([^\s`{]+)/gm;

/**
 * The grammars highlighting `text` in `lang` needs: markdown colours its fenced code with the
 * grammars that are loaded, so those of its fences are loaded first (the colours then do not
 * depend on what was opened before).
 */
function langsFor(lang: ShikiLang, text: string): ShikiLang[] {
  if (lang !== "markdown") return [lang];
  const out = new Set<ShikiLang>([lang]);
  for (const m of text.matchAll(FENCE_OPEN)) {
    const l = langForFence(m[1]);
    if (l) out.add(l);
  }
  return [...out];
}

// Only the theme of the chosen option and colour scheme is fetched; each one once.
const THEME_IMPORTS: Record<ShikiThemeName, () => Promise<unknown>> = {
  "github-light": () => import("shiki/themes/github-light.mjs"),
  "github-dark": () => import("shiki/themes/github-dark.mjs"),
  dracula: () => import("shiki/themes/dracula.mjs"),
  "light-plus": () => import("shiki/themes/light-plus.mjs"),
  "dark-plus": () => import("shiki/themes/dark-plus.mjs"),
};
const themeLoads = new Map<ShikiThemeName, Promise<void>>();

function ensureTheme(hl: HighlighterCore, name: ShikiThemeName): Promise<void> {
  let p = themeLoads.get(name);
  if (!p) {
    p = hl.loadTheme(THEME_IMPORTS[name]() as Parameters<HighlighterCore["loadTheme"]>[0]);
    p.catch(() => themeLoads.delete(name));
    themeLoads.set(name, p);
  }
  return p;
}

/** The highlighter with what highlighting `text` in `lang` with this theme and scheme needs. */
async function prepare(lang: ShikiLang, theme: CodeTheme, scheme: ColorScheme, text: string): Promise<HighlighterCore> {
  const hl = await getHighlighter();
  await Promise.all([ensureTheme(hl, shikiThemes(theme)[scheme]), ...langsFor(lang, text).map((l) => ensureLang(hl, l))]);
  return hl;
}

// Dark+ only: VS Code-like colours for the identifiers TextMate leaves plain (semantic-tokens.ts).
// The colours are the --shiki-light / --shiki-dark variables (see optionsFor).
const semanticPlus: Record<ColorScheme, ShikiTransformer> = {
  light: {
    name: "semantic-plus",
    tokens: (lines) => recolorLines(lines, [{ key: "--shiki-light", palette: LIGHT_PLUS_SEMANTIC }]),
  },
  dark: {
    name: "semantic-plus",
    tokens: (lines) => recolorLines(lines, [{ key: "--shiki-dark", palette: DARK_PLUS_SEMANTIC }]),
  },
};

/**
 * Tokenized once, for the colour scheme shown (a theme pair tokenizes the text once per theme).
 * The colours are CSS variables, --shiki-light or --shiki-dark (globals.css applies the one of
 * the scheme shown): code highlighted for the other scheme, until it is highlighted again, and
 * dark code when printing (which is light) show in the plain text colour.
 */
function optionsFor(lang: ShikiLang, theme: CodeTheme, scheme: ColorScheme) {
  return {
    lang,
    themes: { [scheme]: shikiThemes(theme)[scheme] },
    defaultColor: false as const,
    colorReplacements: COLOR_REPLACEMENTS,
    transformers: theme === "dark-plus" && SEMANTIC_LANGS.has(lang) ? [semanticPlus[scheme]] : [],
  };
}

const cacheKey = (text: string, lang: ShikiLang, theme: CodeTheme, scheme: ColorScheme) => `${scheme}:${theme}:${lang}:${text}`;

/** Resolves after the page has painted (or soon, where frames do not run: a hidden window). */
function afterNextPaint(): Promise<void> {
  return new Promise((resolve) => {
    const t = setTimeout(resolve, 100);
    requestAnimationFrame(() =>
      setTimeout(() => {
        clearTimeout(t);
        resolve();
      }, 0),
    );
  });
}

/** Gives the page a turn (input, rendering) between slices of work. */
function yieldToPage(): Promise<void> {
  const s = (globalThis as { scheduler?: { yield?: () => Promise<void> } }).scheduler;
  if (s?.yield) return s.yield();
  return new Promise((resolve) => {
    const ch = new MessageChannel();
    ch.port1.onmessage = () => resolve();
    ch.port2.postMessage(null);
  });
}

/** Highlighted code blocks (markdown fences): by text, language, theme and scheme. */
const blockCache = new LruCache<string, string>(300, 4_000_000, (html) => html.length);

/** The highlighted HTML of a code block, if it was highlighted before. */
export function cachedHighlight(code: string, lang: ShikiLang, theme: CodeTheme, scheme: ColorScheme): string | undefined {
  return blockCache.get(cacheKey(code, lang, theme, scheme));
}

/** A code block's highlighted HTML, after the page has painted it plain. */
export async function highlight(code: string, lang: ShikiLang, theme: CodeTheme, scheme: ColorScheme): Promise<string> {
  const key = cacheKey(code, lang, theme, scheme);
  const hit = blockCache.get(key);
  if (hit !== undefined) return hit;
  const hl = await prepare(lang, theme, scheme, code);
  await afterNextPaint();
  const html = hl.codeToHtml(code, optionsFor(lang, theme, scheme));
  blockCache.set(key, html);
  return html;
}

/** Lines `start`... of the highlighted code: each line's inner HTML, and the `<pre>`'s attributes. */
export interface HighlightedChunk {
  start: number;
  lines: string[];
  pre: { className: string; style: string };
  /** tokenized without the lines above (planHighlight): replaced when the in-order pass gets there */
  provisional?: boolean;
}

/** Highlighted texts (CodeLines): every line's HTML, by text, language, theme and scheme. */
const linesCache = new LruCache<string, { lines: string[]; pre: HighlightedChunk["pre"] }>(
  12,
  24_000_000,
  (v) => v.lines.reduce((n, l) => n + l.length, 0),
);

interface HastNode {
  type: string;
  tagName?: string;
  properties?: Record<string, unknown>;
  children?: HastNode[];
}

/**
 * Highlights `lines` (a text split at "\n") for one colour scheme, once the page has painted
 * them plain (from the cache at once, when highlighted before): the lines on screen (`visible`,
 * read then) first, then the rest in slices of about SLICE_MS, yielding to the page in between
 * (highlight-plan.ts). Each slice continues the grammar state of the one before, so the result
 * is the same as highlighting the whole text at once. Stops when `cancelled()`.
 */
export async function highlightLines(
  lines: readonly string[],
  lang: ShikiLang,
  theme: CodeTheme,
  scheme: ColorScheme,
  onChunk: (chunk: HighlightedChunk) => void,
  cancelled: () => boolean,
  visible: () => LineSpan | null = () => null,
): Promise<void> {
  const text = lines.join("\n");
  const key = cacheKey(text, lang, theme, scheme);
  const hit = linesCache.get(key);
  if (hit) {
    onChunk({ start: 0, lines: hit.lines, pre: hit.pre });
    return;
  }
  const [hl, { hastToHtml }] = await Promise.all([prepare(lang, theme, scheme, text), import("shiki/core"), afterNextPaint()]);
  if (cancelled()) return;
  const options = optionsFor(lang, theme, scheme);
  const run = (from: number, to: number, grammarState?: GrammarState) => {
    // CRLF text: Shiki drops a "\r" only before a "\n", so the chunk's last line would keep it
    const part = lines.slice(from, to).map((l) => (l.endsWith("\r") ? l.slice(0, -1) : l));
    const root = hl.codeToHast(part.join("\n"), { ...options, grammarState });
    const pre = (root.children as HastNode[]).find((n) => n.tagName === "pre");
    const code = pre?.children?.find((n) => n.tagName === "code");
    const els = (code?.children ?? []).filter((n) => n.type === "element");
    const cls = pre?.properties?.className ?? pre?.properties?.class;
    return {
      state: hl.getLastGrammarState(root),
      lines: els.map((el) => hastToHtml((el.children ?? []) as Parameters<typeof hastToHtml>[0])),
      pre: { className: Array.isArray(cls) ? cls.join(" ") : String(cls ?? "shiki"), style: String(pre?.properties?.style ?? "") },
    };
  };
  const plan = planHighlight(lines.length, visible());
  if (plan.provisional) {
    const { from, start, end } = plan.provisional;
    const r = run(from, end + 1);
    onChunk({ start, lines: r.lines.slice(start - from), pre: r.pre, provisional: true });
    await yieldToPage();
  }
  const all: string[] = [];
  let pre: HighlightedChunk["pre"] = { className: "shiki", style: "" };
  let state: GrammarState | undefined;
  let size = plan.firstChunk;
  for (let start = 0; start < lines.length; ) {
    if (cancelled()) return;
    const t = performance.now();
    const end = Math.min(lines.length, start + size);
    const r = run(start, end, state);
    state = r.state;
    pre = r.pre;
    onChunk({ start, lines: r.lines, pre: r.pre });
    for (const l of r.lines) all.push(l);
    size = nextChunkLines(end - start, performance.now() - t);
    start = end;
    if (start < lines.length) await yieldToPage();
  }
  linesCache.set(key, { lines: all, pre });
}

/** The grammars warmed at idle after the app's first paint: the most common ones. */
const WARM: [ShikiLang, string][] = [
  [
    "python",
    'from __future__ import annotations\nimport os\n\n\n@dataclass\nclass Item(Base):\n    """Doc."""\n\n    name: str = "x"\n\n    def run(self, n: int = 0) -> list[str]:\n        # comment\n        if n > 1 and self.name:\n            return [f"{self.name}-{i}" for i in range(n)]\n        raise ValueError(r"\\d+")\n',
  ],
  [
    "typescript",
    'import { a, type B } from "./b";\n\nexport interface Props<T> {\n  id: number;\n  items?: readonly T[];\n}\n\n/** Doc. */\nexport async function run(x: string, n = 0): Promise<void> {\n  // comment\n  const re = /a+b/g;\n  for (const k of Object.keys({ a: 1 })) console.log(`${k}:${n}`, re);\n  await new Promise((r) => setTimeout(r, 0));\n}\n',
  ],
  [
    "tsx",
    '"use client";\nimport { useState } from "react";\n\nexport function View({ title }: { title: string }) {\n  const [n, setN] = useState(0);\n  // comment\n  return (\n    <div className="p-2" onClick={() => setN(n + 1)}>\n      {title ? <span>{`${title}: ${n}`}</span> : null}\n    </div>\n  );\n}\n',
  ],
  ["markdown", "# Title\n\nSome *text* with `code` and a [link](x.md).\n\n- item\n- **bold**\n\n| a | b |\n|---|---|\n| 1 | 2 |\n"],
  ["json", '{\n  "name": "x",\n  "n": 1,\n  "ok": true,\n  "list": [null, 2.5]\n}\n'],
];

let warmed = false;

/**
 * Loads the highlighter, the code theme shown and the common grammars when the page is idle,
 * and tokenizes a sample in each, a line at a time (that compiles the grammar's common regexes:
 * a grammar's first highlight otherwise spends up to ~0.5 s on them).
 */
export function warmHighlighter(): () => void {
  if (warmed) return () => undefined;
  warmed = true;
  let stopped = false;
  (async () => {
    const theme = codeThemePref.get();
    const scheme: ColorScheme = document.documentElement.classList.contains("dark") ? "dark" : "light";
    const themeName = shikiThemes(theme)[scheme];
    for (const [lang, sample] of WARM) {
      await idle({ timeout: 3000, fallbackMs: 50 });
      if (stopped) return;
      const hl = await prepare(lang, theme, scheme, "");
      let state: GrammarState | undefined;
      let sliceStart = performance.now();
      for (const line of sample.split("\n")) {
        if (performance.now() - sliceStart > SLICE_MS) {
          await idle({ timeout: 3000, fallbackMs: 50 });
          if (stopped) return;
          sliceStart = performance.now();
        }
        const tokens = hl.codeToTokensBase(line, { lang, theme: themeName, grammarState: state });
        state = hl.getLastGrammarState(tokens);
      }
    }
  })().catch(() => {
    warmed = false;
  });
  return () => {
    stopped = true;
    warmed = false;
  };
}
