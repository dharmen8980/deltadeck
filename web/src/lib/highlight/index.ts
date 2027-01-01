// The highlighter, as the viewers and the app shell use it (the old lib/shiki.ts). The option,
// pref, window and plan modules are imported by their own paths.
export { langForFence, langForFile } from "./fence-langs.ts";
export type { ShikiLang } from "./languages.ts";
export { cachedHighlight, highlight, highlightLines } from "./render.ts";
export { warmHighlighter } from "./warm.ts";
