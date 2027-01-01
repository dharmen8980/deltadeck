// Warming the highlighter at idle after the app's first paint, so the first code opened does not
// wait for the grammar's regexes to compile.
import type { GrammarState } from "shiki/core";
import { idle } from "@/lib/util/scheduling";
import { shikiThemes, type ColorScheme } from "@/lib/highlight/code-theme";
import { codeThemePref } from "@/lib/highlight/code-theme-pref";
import { SLICE_MS, WARM_IDLE_FALLBACK_MS, WARM_IDLE_TIMEOUT_MS } from "@/lib/highlight/constants";
import { prepare } from "@/lib/highlight/loader";
import { WARM_SAMPLES } from "@/lib/highlight/warm-samples";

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
    for (const [lang, sample] of WARM_SAMPLES) {
      await idle({ timeout: WARM_IDLE_TIMEOUT_MS, fallbackMs: WARM_IDLE_FALLBACK_MS });
      if (stopped) return;
      const hl = await prepare(lang, theme, scheme, "");
      let state: GrammarState | undefined;
      let sliceStart = performance.now();
      for (const line of sample.split("\n")) {
        if (performance.now() - sliceStart > SLICE_MS) {
          await idle({ timeout: WARM_IDLE_TIMEOUT_MS, fallbackMs: WARM_IDLE_FALLBACK_MS });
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
