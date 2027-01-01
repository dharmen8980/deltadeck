// Which Shiki grammar highlights a file (by name and extension) or a markdown fence (by its info
// string), and the grammars a markdown text's fences need.
import { isDockerfile, isHtmlJinja, languageFor, LANGUAGES, type ShikiLang } from "@/lib/highlight/languages";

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

const FENCE_OPEN = /^[ \t]{0,3}(?:`{3,}|~{3,})[ \t]*([^\s`{]+)/gm;

/**
 * The grammars highlighting `text` in `lang` needs: markdown colours its fenced code with the
 * grammars that are loaded, so those of its fences are loaded first (the colours then do not
 * depend on what was opened before).
 */
export function langsFor(lang: ShikiLang, text: string): ShikiLang[] {
  if (lang !== "markdown") return [lang];
  const out = new Set<ShikiLang>([lang]);
  for (const m of text.matchAll(FENCE_OPEN)) {
    const l = langForFence(m[1]);
    if (l) out.add(l);
  }
  return [...out];
}
