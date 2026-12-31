"use client";

import { CODE_THEME_DEFAULT, CODE_THEME_KEY, parseCodeTheme, serializeCodeTheme, type CodeTheme } from "@/lib/code-theme";
import { useEffect } from "react";

import { createPref, usePref } from "@/lib/prefs";

/** The syntax theme option, saved per browser. */
export const codeThemePref = createPref<CodeTheme>(CODE_THEME_KEY, parseCodeTheme, serializeCodeTheme);

export function useCodeTheme(): CodeTheme {
  const theme = usePref(codeThemePref, CODE_THEME_DEFAULT);
  // <html data-code-theme>: theme-specific CSS for code areas (Dark+ text rendering, globals.css)
  useEffect(() => {
    document.documentElement.dataset.codeTheme = theme;
  }, [theme]);
  return theme;
}
