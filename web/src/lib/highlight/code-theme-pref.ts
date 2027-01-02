"use client";

import { CODE_THEME_DEFAULT, CODE_THEME_KEY, parseCodeTheme, serializeCodeTheme, type CodeTheme, type ColorScheme } from "@/lib/highlight/code-theme";
import { useEffect } from "react";
import { useTheme } from "next-themes";

import { createPref, usePref } from "@/lib/prefs/prefs";

/** The syntax theme option, saved per browser. */
export const codeThemePref = createPref<CodeTheme>(CODE_THEME_KEY, parseCodeTheme, serializeCodeTheme);

export function useCodeTheme(): CodeTheme {
  const theme = usePref(codeThemePref, CODE_THEME_DEFAULT);
  // <html data-code-theme>: theme-specific CSS for code areas (Dark+ text rendering, styles/viewer.css)
  useEffect(() => {
    document.documentElement.dataset.codeTheme = theme;
  }, [theme]);
  return theme;
}

/** The light or dark mode shown (the PDF print page is always light), which code is highlighted for. */
export function useColorScheme(): ColorScheme {
  // next-themes' resolvedTheme ignores forcedTheme (the print page's light), so it goes first
  const { forcedTheme, resolvedTheme: resolved } = useTheme();
  const resolvedTheme = forcedTheme ?? resolved;
  // before next-themes has resolved it: the class it set on <html> before the first paint
  const dark = resolvedTheme ? resolvedTheme === "dark" : typeof document !== "undefined" && document.documentElement.classList.contains("dark");
  return dark ? "dark" : "light";
}
