// The syntax theme option (header theme menu): which shiki themes colour code in light and dark
// mode. Pure, with relative imports only, so node tests can load it; the saved pref is in code-theme-pref.ts.

import { STORAGE_KEYS } from "../constants/storage-keys.ts";

export const CODE_THEMES = ["default", "dracula", "dark-plus"] as const;
export type CodeTheme = (typeof CODE_THEMES)[number];

export const CODE_THEME_DEFAULT: CodeTheme = "default";
export const CODE_THEME_KEY = STORAGE_KEYS.codeTheme;

export const CODE_THEME_LABELS: Record<CodeTheme, string> = {
  default: "Default",
  dracula: "Dracula",
  "dark-plus": "Dark+",
};

/** The app's light or dark mode, resolved: code is highlighted for the one shown. */
export type ColorScheme = "light" | "dark";

export type ShikiThemeName = "github-light" | "github-dark" | "dracula" | "light-plus" | "dark-plus";

/** The shiki themes for light and dark mode. */
export function shikiThemes(theme: CodeTheme): { light: ShikiThemeName; dark: ShikiThemeName } {
  switch (theme) {
    case "dracula":
      return { light: "github-light", dark: "dracula" };
    case "dark-plus":
      return { light: "light-plus", dark: "dark-plus" };
    default:
      return { light: "github-light", dark: "github-dark" };
  }
}

/**
 * Theme colours swapped for ones readable on --code-bg (at least 3:1). Shiki looks colours up
 * lower-cased, per theme.
 */
export const COLOR_REPLACEMENTS: Partial<Record<ShikiThemeName, Record<string, string>>> = {
  dracula: { "#6272a4": "#7282b4" }, // comments: 3.7:1 -> 4.6:1 on the dark --code-bg
  "dark-plus": { "#000080": "#569cd6" }, // "header" scope: navy on dark is unreadable
};

/** A saved value (null: none) as an option; anything unknown is the default. */
export function parseCodeTheme(raw: string | null): CodeTheme {
  return (CODE_THEMES as readonly string[]).includes(raw ?? "") ? (raw as CodeTheme) : CODE_THEME_DEFAULT;
}

/** The string to save; the default is not saved. */
export function serializeCodeTheme(theme: CodeTheme): string | null {
  return theme === CODE_THEME_DEFAULT ? null : theme;
}
