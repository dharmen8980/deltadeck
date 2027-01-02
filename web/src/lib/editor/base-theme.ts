// The editor's chrome (gutters, selection, search panel, tooltips), following the app's CSS
// variables (imported only inside the lazy editor chunk).

import type { Extension } from "@codemirror/state";
import { EditorView } from "@codemirror/view";

export function baseTheme(dark: boolean, fg: string): Extension {
  return EditorView.theme(
    {
      "&": {
        height: "100%",
        backgroundColor: "var(--code-bg)",
        color: fg,
        fontSize: "13px",
      },
      "&.cm-focused": { outline: "none" },
      ".cm-scroller": { fontFamily: "var(--font-mono)", lineHeight: "1.55" },
      ".cm-content": { caretColor: "var(--foreground)", paddingBottom: "40vh" },
      ".cm-cursor, .cm-dropCursor": { borderLeftColor: "var(--foreground)" },
      ".cm-gutters": {
        backgroundColor: "var(--code-bg)",
        color: "var(--muted-foreground)",
        borderRight: "1px solid var(--border)",
      },
      ".cm-activeLineGutter": { backgroundColor: dark ? "oklch(1 0 0 / 8%)" : "oklch(0 0 0 / 6%)" },
      ".cm-activeLine": { backgroundColor: dark ? "oklch(1 0 0 / 4%)" : "oklch(0 0 0 / 3%)" },
      "&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection":
        { backgroundColor: dark ? "oklch(0.55 0.12 250 / 45%)" : "oklch(0.75 0.1 250 / 40%)" },
      ".cm-searchMatch": { backgroundColor: dark ? "oklch(0.7 0.15 90 / 35%)" : "oklch(0.9 0.15 95 / 70%)" },
      ".cm-searchMatch.cm-searchMatch-selected": {
        backgroundColor: dark ? "oklch(0.7 0.17 60 / 55%)" : "oklch(0.8 0.17 70 / 80%)",
      },
      ".cm-selectionMatch": { backgroundColor: dark ? "oklch(1 0 0 / 10%)" : "oklch(0 0 0 / 7%)" },
      ".cm-panels": {
        backgroundColor: "var(--popover)",
        color: "var(--popover-foreground)",
      },
      ".cm-panels.cm-panels-top": { borderBottom: "1px solid var(--border)" },
      ".cm-panels.cm-panels-bottom": { borderTop: "1px solid var(--border)" },
      ".cm-panel.cm-search input, .cm-panel.cm-search button": { fontSize: "12px" },
      ".cm-panel.cm-search": { padding: "6px 28px 6px 8px", fontSize: "12px", fontFamily: "var(--font-sans)" },
      ".cm-panel.cm-search label": {
        display: "inline-flex",
        alignItems: "center",
        gap: "4px",
        margin: "0 6px",
        color: "var(--muted-foreground)",
        fontSize: "12px",
      },
      ".cm-panel.cm-search input[type=checkbox]": { accentColor: "var(--primary)", margin: "0" },
      ".cm-panel.cm-search [name=close]": {
        top: "6px",
        right: "8px",
        width: "20px",
        height: "20px",
        borderRadius: "4px",
        color: "var(--muted-foreground)",
        fontSize: "16px",
        lineHeight: "18px",
        cursor: "pointer",
      },
      ".cm-panel.cm-search [name=close]:hover": { backgroundColor: "var(--accent)", color: "var(--foreground)" },
      ".cm-textfield:focus": {
        outline: "none",
        borderColor: "var(--ring)",
        boxShadow: "0 0 0 2px color-mix(in oklch, var(--ring) 40%, transparent)",
      },
      ".cm-button:hover": { backgroundColor: "var(--accent)", color: "var(--accent-foreground)" },
      ".cm-button:focus-visible": { outline: "2px solid var(--ring)", outlineOffset: "1px" },
      ".cm-textfield": {
        backgroundColor: "var(--background)",
        color: "var(--foreground)",
        border: "1px solid var(--input)",
        borderRadius: "6px",
        padding: "2px 6px",
      },
      ".cm-button": {
        backgroundImage: "none",
        backgroundColor: "var(--secondary)",
        color: "var(--secondary-foreground)",
        border: "1px solid var(--border)",
        borderRadius: "6px",
      },
      ".cm-tooltip": {
        backgroundColor: "var(--popover)",
        color: "var(--popover-foreground)",
        border: "1px solid var(--border)",
      },
      ".cm-foldPlaceholder": { backgroundColor: "var(--muted)", border: "1px solid var(--border)" },
    },
    { dark },
  );
}
