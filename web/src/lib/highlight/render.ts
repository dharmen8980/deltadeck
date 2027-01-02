// Highlighting: code blocks to HTML, and texts to per-line HTML in slices (CodeLines).
import type { GrammarState, ShikiTransformer } from "shiki/core";
import { afterNextPaint, yieldToPage } from "@/lib/util/scheduling";
import { COLOR_REPLACEMENTS, shikiThemes, type CodeTheme, type ColorScheme } from "@/lib/highlight/code-theme";
import type { LineSpan } from "@/lib/highlight/code-window";
import { BLOCK_CACHE_MAX_BYTES, BLOCK_CACHE_MAX_ENTRIES, LINES_CACHE_MAX_BYTES, LINES_CACHE_MAX_ENTRIES } from "@/lib/highlight/constants";
import { nextChunkLines, planHighlight } from "@/lib/highlight/highlight-plan";
import type { ShikiLang } from "@/lib/highlight/languages";
import { prepare } from "@/lib/highlight/loader";
import { DARK_PLUS_SEMANTIC, LIGHT_PLUS_SEMANTIC, recolorLines, SEMANTIC_LANGS } from "@/lib/highlight/semantic-tokens";
import { LruCache } from "@/lib/files/cache/lru-cache";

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
 * The colours are CSS variables, --shiki-light or --shiki-dark (styles/viewer.css applies the one of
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

/** Highlighted code blocks (markdown fences): by text, language, theme and scheme. */
const blockCache = new LruCache<string, string>(BLOCK_CACHE_MAX_ENTRIES, BLOCK_CACHE_MAX_BYTES, (html) => html.length);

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
  LINES_CACHE_MAX_ENTRIES,
  LINES_CACHE_MAX_BYTES,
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
