// Fine-grained shiki bundle: core + JavaScript regex engine (no WASM, so no
// 'wasm-unsafe-eval' in the CSP) + only the grammars we need.
import type { HighlighterCore } from "shiki/core";
import { shikiThemes, type CodeTheme, type ColorScheme, type ShikiThemeName } from "@/lib/highlight/code-theme";
import { langsFor } from "@/lib/highlight/fence-langs";
import type { ShikiLang } from "@/lib/highlight/languages";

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
export async function prepare(lang: ShikiLang, theme: CodeTheme, scheme: ColorScheme, text: string): Promise<HighlighterCore> {
  const hl = await getHighlighter();
  await Promise.all([ensureTheme(hl, shikiThemes(theme)[scheme]), ...langsFor(lang, text).map((l) => ensureLang(hl, l))]);
  return hl;
}
