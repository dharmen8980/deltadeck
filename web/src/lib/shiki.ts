// Fine-grained shiki bundle: core + JavaScript regex engine (no WASM, so no
// 'wasm-unsafe-eval' in the CSP) + only the grammars we need.
import type { HighlighterCore, ShikiTransformer } from "shiki/core";
import { COLOR_REPLACEMENTS, shikiThemes, type CodeTheme, type ShikiThemeName } from "@/lib/code-theme";
import { DARK_PLUS_SEMANTIC, LIGHT_PLUS_SEMANTIC, recolorLines, SEMANTIC_LANGS } from "@/lib/semantic-tokens";
import { isDockerfile, isHtmlJinja, languageFor, LANGUAGES, type ShikiLang } from "@/lib/languages";

export type { ShikiLang };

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
        themes: [], // loaded per code theme option (ensureThemes)
        langs: [
          import("shiki/langs/python.mjs"),
          import("shiki/langs/shellscript.mjs"),
          import("shiki/langs/json.mjs"),
          import("shiki/langs/yaml.mjs"),
          import("shiki/langs/toml.mjs"),
          import("shiki/langs/typescript.mjs"),
          import("shiki/langs/javascript.mjs"),
          import("shiki/langs/tsx.mjs"),
          import("shiki/langs/sql.mjs"),
          import("shiki/langs/ini.mjs"),
          import("shiki/langs/html.mjs"),
          import("shiki/langs/css.mjs"),
          import("shiki/langs/dockerfile.mjs"),
          import("shiki/langs/jinja.mjs"), // also brings jinja-html
          import("shiki/langs/markdown.mjs"),
        ],
        engine: createJavaScriptRegexEngine({ forgiving: true }),
      });
    })();
    highlighterPromise.catch(() => {
      highlighterPromise = null;
    });
  }
  return highlighterPromise;
}

// Only the themes of the chosen option are fetched; each one once.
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

const lineNumbers: ShikiTransformer = {
  name: "line-numbers",
  line(node, line) {
    node.properties["data-line"] = String(line);
    node.properties["id"] = `L${line}`;
  },
};

// Dark+ only: VS Code-like colours for the identifiers TextMate leaves plain (semantic-tokens.ts).
// With dual themes, the light colour is inline and the dark one is the --shiki-dark variable.
const semanticPlus: ShikiTransformer = {
  name: "semantic-plus",
  tokens(lines) {
    return recolorLines(lines, [
      { key: "color", palette: LIGHT_PLUS_SEMANTIC },
      { key: "--shiki-dark", palette: DARK_PLUS_SEMANTIC },
    ]);
  },
};

export async function highlight(
  code: string,
  lang: ShikiLang,
  theme: CodeTheme,
  opts: { lineNumbers?: boolean } = {},
): Promise<string> {
  const hl = await getHighlighter();
  const themes = shikiThemes(theme);
  await Promise.all([ensureTheme(hl, themes.light), ensureTheme(hl, themes.dark)]);
  return hl.codeToHtml(code, {
    lang,
    themes,
    colorReplacements: COLOR_REPLACEMENTS,
    transformers: [
      ...(opts.lineNumbers ? [lineNumbers] : []),
      ...(theme === "dark-plus" && SEMANTIC_LANGS.has(lang) ? [semanticPlus] : []),
    ],
  });
}
