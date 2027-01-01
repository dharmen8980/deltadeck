"use client";

// CodeMirror 6 wrapper. Loaded lazily (only when someone enters edit mode), so
// the read-only viewer bundle does not grow.

import { useCallback, useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { useHotkey } from "@/hooks/use-hotkey";
import { useWindowEvent } from "@/hooks/use-window-event";
import {
  autocompletion,
  closeBrackets,
  closeBracketsKeymap,
  closeCompletion,
  completionKeymap,
  completionStatus,
} from "@codemirror/autocomplete";
import { defaultKeymap, history, historyKeymap, indentWithTab } from "@codemirror/commands";
import { css } from "@codemirror/lang-css";
import { html } from "@codemirror/lang-html";
import { javascript } from "@codemirror/lang-javascript";
import { json } from "@codemirror/lang-json";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { python } from "@codemirror/lang-python";
import { yaml } from "@codemirror/lang-yaml";
import {
  bracketMatching,
  foldGutter,
  foldKeymap,
  HighlightStyle,
  indentOnInput,
  StreamLanguage,
  syntaxHighlighting,
} from "@codemirror/language";
import { diff as diffMode } from "@codemirror/legacy-modes/mode/diff";
import { dockerFile } from "@codemirror/legacy-modes/mode/dockerfile";
import { go } from "@codemirror/legacy-modes/mode/go";
import { jinja2 } from "@codemirror/legacy-modes/mode/jinja2";
import { properties } from "@codemirror/legacy-modes/mode/properties";
import { rust } from "@codemirror/legacy-modes/mode/rust";
import { shell } from "@codemirror/legacy-modes/mode/shell";
import { standardSQL } from "@codemirror/legacy-modes/mode/sql";
import { toml } from "@codemirror/legacy-modes/mode/toml";
import { xml } from "@codemirror/legacy-modes/mode/xml";
import {
  closeSearchPanel,
  findNext,
  findPrevious,
  highlightSelectionMatches,
  openSearchPanel,
  search,
  searchKeymap,
  searchPanelOpen,
} from "@codemirror/search";
import { Compartment, EditorSelection, EditorState, Prec, Text, type Extension } from "@codemirror/state";
import {
  crosshairCursor,
  drawSelection,
  dropCursor,
  EditorView,
  highlightActiveLine,
  highlightActiveLineGutter,
  highlightSpecialChars,
  keymap,
  lineNumbers,
  rectangularSelection,
} from "@codemirror/view";
import { tags as t } from "@lezer/highlight";
import type { TreeResponse } from "@/lib/api";
import type { CodeTheme } from "@/lib/highlight/code-theme";
import { codeThemePref, useCodeTheme } from "@/lib/highlight/code-theme-pref";
import type { EditorLang } from "@/lib/edit/editor-lang";
import { findKeyAction, menuEchoFilter } from "@/lib/find/keys";
import { FIND_EVENT, type FindAction } from "@/lib/find/registry";
import { isMacPlatform, isTypingTarget } from "@/lib/keys/keys";
import { completionSources, type CompleteEnv } from "./completions";

function langExtension(lang: EditorLang): Extension {
  switch (lang) {
    case "markdown":
      return markdown({ base: markdownLanguage });
    case "json":
      return json();
    case "python":
      return python();
    case "yaml":
      return yaml();
    case "shell":
      return StreamLanguage.define(shell);
    case "javascript":
      return javascript();
    case "jsx":
      return javascript({ jsx: true });
    case "typescript":
      return javascript({ typescript: true });
    case "tsx":
      return javascript({ typescript: true, jsx: true });
    case "css":
      return css();
    case "html":
      return html();
    case "xml":
      return StreamLanguage.define(xml);
    case "toml":
      return StreamLanguage.define(toml);
    case "sql":
      return StreamLanguage.define(standardSQL);
    case "dockerfile":
      return StreamLanguage.define(dockerFile);
    case "go":
      return StreamLanguage.define(go);
    case "rust":
      return StreamLanguage.define(rust);
    case "diff":
      return StreamLanguage.define(diffMode);
    case "ini":
      return StreamLanguage.define(properties);
    case "jinja":
      return StreamLanguage.define(jinja2);
    default:
      return [];
  }
}

// ---------- themes (follow the app's CSS variables) ----------

function baseTheme(dark: boolean, fg: string): Extension {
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

// GitHub light (the viewer's github-light shiki theme)
const githubLight = HighlightStyle.define([
  { tag: [t.keyword, t.modifier, t.operatorKeyword, t.controlKeyword], color: "#cf222e" },
  { tag: [t.string, t.special(t.string), t.regexp], color: "#0a3069" },
  { tag: [t.number, t.bool, t.null, t.atom], color: "#0550ae" },
  { tag: [t.comment, t.lineComment, t.blockComment], color: "#6e7781", fontStyle: "italic" },
  { tag: [t.function(t.variableName), t.function(t.propertyName)], color: "#8250df" },
  { tag: [t.typeName, t.className, t.namespace], color: "#953800" },
  { tag: [t.propertyName, t.attributeName], color: "#0550ae" },
  { tag: [t.definition(t.variableName)], color: "#953800" },
  { tag: [t.tagName], color: "#116329" },
  { tag: t.heading, color: "#0550ae", fontWeight: "bold" },
  { tag: t.strong, fontWeight: "bold" },
  { tag: t.emphasis, fontStyle: "italic" },
  { tag: t.strikethrough, textDecoration: "line-through" },
  { tag: [t.link, t.url], color: "#0969da", textDecoration: "underline" },
  { tag: [t.monospace], color: "#953800" },
  { tag: [t.quote], color: "#57606a" },
  { tag: [t.meta, t.processingInstruction], color: "#6e7781" },
  { tag: t.inserted, color: "#116329" },
  { tag: t.deleted, color: "#82071e" },
  { tag: t.invalid, color: "#cf222e" },
]);

// GitHub dark (the viewer's github-dark shiki theme)
const githubDark = HighlightStyle.define([
  { tag: [t.keyword, t.modifier, t.operatorKeyword, t.controlKeyword], color: "#ff7b72" },
  { tag: [t.string, t.special(t.string), t.regexp], color: "#a5d6ff" },
  { tag: [t.number, t.bool, t.null, t.atom], color: "#79c0ff" },
  { tag: [t.comment, t.lineComment, t.blockComment], color: "#8b949e", fontStyle: "italic" },
  { tag: [t.function(t.variableName), t.function(t.propertyName)], color: "#d2a8ff" },
  { tag: [t.typeName, t.className, t.namespace], color: "#ffa657" },
  { tag: [t.propertyName, t.attributeName], color: "#79c0ff" },
  { tag: [t.definition(t.variableName)], color: "#ffa657" },
  { tag: [t.tagName], color: "#7ee787" },
  { tag: t.heading, color: "#79c0ff", fontWeight: "bold" },
  { tag: t.strong, fontWeight: "bold" },
  { tag: t.emphasis, fontStyle: "italic" },
  { tag: t.strikethrough, textDecoration: "line-through" },
  { tag: [t.link, t.url], color: "#58a6ff", textDecoration: "underline" },
  { tag: [t.monospace], color: "#ffa657" },
  { tag: [t.quote], color: "#8b949e" },
  { tag: [t.meta, t.processingInstruction], color: "#8b949e" },
  { tag: t.inserted, color: "#7ee787" },
  { tag: t.deleted, color: "#ffa198" },
  { tag: t.invalid, color: "#ff7b72" },
]);

// Dracula (as in VS Code; comments lifted to #7282b4 to read on --code-bg)
const dracula = HighlightStyle.define([
  { tag: [t.keyword, t.modifier, t.operatorKeyword, t.controlKeyword], color: "#ff79c6" },
  { tag: [t.string, t.special(t.string), t.regexp], color: "#f1fa8c" },
  { tag: [t.number, t.bool, t.null, t.atom, t.constant(t.variableName)], color: "#bd93f9" },
  { tag: [t.comment, t.lineComment, t.blockComment], color: "#7282b4", fontStyle: "italic" },
  { tag: [t.function(t.variableName), t.function(t.propertyName)], color: "#50fa7b" },
  { tag: [t.typeName, t.className, t.namespace, t.standard(t.variableName)], color: "#8be9fd" },
  { tag: [t.attributeName], color: "#ffb86c" },
  { tag: [t.local(t.variableName), t.special(t.variableName)], color: "#ffb86c", fontStyle: "italic" },
  { tag: [t.tagName], color: "#ff79c6" },
  { tag: t.heading, color: "#bd93f9", fontWeight: "bold" },
  { tag: t.strong, color: "#ffb86c", fontWeight: "bold" },
  { tag: t.emphasis, color: "#f1fa8c", fontStyle: "italic" },
  { tag: t.strikethrough, textDecoration: "line-through" },
  { tag: [t.link, t.url], color: "#8be9fd", textDecoration: "underline" },
  { tag: [t.monospace], color: "#50fa7b" },
  { tag: [t.quote], color: "#f1fa8c", fontStyle: "italic" },
  { tag: [t.meta, t.processingInstruction], color: "#7282b4" },
  { tag: t.inserted, color: "#50fa7b" },
  { tag: t.deleted, color: "#ff5555" },
  { tag: t.invalid, color: "#ff5555" },
]);

// VS Code Dark+
const darkPlus = HighlightStyle.define([
  { tag: [t.keyword, t.modifier, t.operatorKeyword, t.definitionKeyword, t.self], color: "#569cd6" },
  { tag: [t.controlKeyword, t.moduleKeyword], color: "#c586c0" },
  { tag: [t.string, t.special(t.string)], color: "#ce9178" },
  { tag: [t.regexp], color: "#d16969" },
  { tag: [t.number], color: "#b5cea8" },
  { tag: [t.bool, t.null, t.atom], color: "#569cd6" },
  { tag: [t.constant(t.variableName), t.standard(t.variableName)], color: "#4fc1ff" },
  { tag: [t.comment, t.lineComment, t.blockComment], color: "#6a9955" },
  {
    tag: [t.function(t.variableName), t.function(t.propertyName), t.function(t.definition(t.variableName))],
    color: "#dcdcaa",
  },
  { tag: [t.typeName, t.className, t.namespace], color: "#4ec9b0" },
  { tag: [t.variableName, t.propertyName, t.attributeName, t.definition(t.variableName)], color: "#9cdcfe" },
  { tag: [t.tagName], color: "#569cd6" },
  { tag: t.heading, color: "#569cd6", fontWeight: "bold" },
  { tag: t.strong, fontWeight: "bold" },
  { tag: t.emphasis, fontStyle: "italic" },
  { tag: t.strikethrough, textDecoration: "line-through" },
  { tag: [t.link, t.url], color: "#4fc1ff", textDecoration: "underline" },
  { tag: [t.monospace], color: "#ce9178" },
  { tag: [t.quote], color: "#6a9955" },
  { tag: [t.meta, t.processingInstruction], color: "#569cd6" },
  { tag: t.inserted, color: "#b5cea8" },
  { tag: t.deleted, color: "#ce9178" },
  { tag: t.invalid, color: "#f44747" },
]);

// VS Code Light+
const lightPlus = HighlightStyle.define([
  { tag: [t.keyword, t.modifier, t.operatorKeyword, t.definitionKeyword, t.self], color: "#0000ff" },
  { tag: [t.controlKeyword, t.moduleKeyword], color: "#af00db" },
  { tag: [t.string, t.special(t.string)], color: "#a31515" },
  { tag: [t.regexp], color: "#811f3f" },
  { tag: [t.number], color: "#098658" },
  { tag: [t.bool, t.null, t.atom], color: "#0000ff" },
  { tag: [t.constant(t.variableName), t.standard(t.variableName)], color: "#0070c1" },
  { tag: [t.comment, t.lineComment, t.blockComment], color: "#008000" },
  {
    tag: [t.function(t.variableName), t.function(t.propertyName), t.function(t.definition(t.variableName))],
    color: "#795e26",
  },
  { tag: [t.typeName, t.className, t.namespace], color: "#267f99" },
  { tag: [t.variableName, t.propertyName, t.attributeName, t.definition(t.variableName)], color: "#001080" },
  { tag: [t.tagName], color: "#800000" },
  { tag: t.heading, color: "#800000", fontWeight: "bold" },
  { tag: t.strong, fontWeight: "bold" },
  { tag: t.emphasis, fontStyle: "italic" },
  { tag: t.strikethrough, textDecoration: "line-through" },
  { tag: [t.link, t.url], color: "#0070c1", textDecoration: "underline" },
  { tag: [t.monospace], color: "#a31515" },
  { tag: [t.quote], color: "#008000" },
  { tag: [t.meta, t.processingInstruction], color: "#0000ff" },
  { tag: t.inserted, color: "#098658" },
  { tag: t.deleted, color: "#a31515" },
  { tag: t.invalid, color: "#cd3131" },
]);

const PALETTES: Record<CodeTheme, { light: [HighlightStyle, string]; dark: [HighlightStyle, string] }> = {
  default: { light: [githubLight, "var(--foreground)"], dark: [githubDark, "var(--foreground)"] },
  dracula: { light: [githubLight, "var(--foreground)"], dark: [dracula, "#f8f8f2"] },
  "dark-plus": { light: [lightPlus, "#000000"], dark: [darkPlus, "#d4d4d4"] },
};

function themeExtension(dark: boolean, codeTheme: CodeTheme): Extension {
  const [style, fg] = PALETTES[codeTheme][dark ? "dark" : "light"];
  return [baseTheme(dark, fg), syntaxHighlighting(style)];
}

// ---------- component ----------

export interface CodeEditorHandle {
  /** document text, joined with the file's own line separator */
  getText: () => string;
  /** the current immutable document (cheap; compare with `isSame`) */
  getDoc: () => Text | null;
  /** text of a document captured earlier with getDoc() */
  textOf: (doc: Text) => string;
  isSame: (a: Text | null, b: Text | null) => boolean;
  /** Replace the whole document (keeps undo history unless `resetHistory`). */
  setText: (text: string) => void;
  /** true when the document equals `text` */
  equals: (text: string) => boolean;
  focus: () => void;
  openSearch: () => void;
  gotoLine: (line: number, col?: number) => void;
  /** insert at pos (or the cursor); `block` puts the text on its own line(s) */
  insertAt: (pos: number | null, text: string, block?: boolean) => void;
  cursor: () => number;
  /** 0..1 position of the top visible line */
  scrollFraction: () => number;
}

export interface CodeEditorProps {
  initialText: string;
  crlf: boolean;
  lang: EditorLang;
  dark: boolean;
  wrap: boolean;
  label: string;
  /** the file being edited (root-relative) and the folder's tree, for completions */
  path?: string;
  tree?: TreeResponse | null;
  onDocChange?: () => void;
  onSave?: () => void;
  /** Escape outside the search panel; return true when handled */
  onEscape?: () => boolean;
  /** Pasted/dropped files; return true when handled */
  onFiles?: (files: File[], pos: number | null) => boolean;
  onScrollFraction?: (fraction: number) => void;
  /** the view exists and the handle is usable */
  onReady?: () => void;
  handleRef?: Ref<CodeEditorHandle>;
}

export default function CodeEditor({
  initialText,
  crlf,
  lang,
  dark,
  wrap,
  label,
  path,
  tree,
  onDocChange,
  onSave,
  onEscape,
  onFiles,
  onScrollFraction,
  onReady,
  handleRef,
}: CodeEditorProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const comps = useRef({ lang: new Compartment(), theme: new Compartment(), wrap: new Compartment() });
  const cb = useRef({ onDocChange, onSave, onEscape, onFiles, onScrollFraction, onReady, path, tree });
  useEffect(() => {
    cb.current = { onDocChange, onSave, onEscape, onFiles, onScrollFraction, onReady, path, tree };
  });
  const env = useRef<CompleteEnv>({ path: () => cb.current.path ?? "", tree: () => cb.current.tree ?? null });
  const codeTheme = useCodeTheme();
  const initial = useRef({ initialText, crlf, lang, dark, wrap, label });

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const init = initial.current;
    const c = comps.current;
    const fileList = (list: FileList | null | undefined): File[] => (list ? Array.from(list) : []);
    const state = EditorState.create({
      doc: init.initialText,
      extensions: [
        ...(init.crlf ? [EditorState.lineSeparator.of("\r\n")] : []),
        lineNumbers(),
        highlightActiveLineGutter(),
        highlightSpecialChars(),
        history(),
        foldGutter(),
        drawSelection(),
        dropCursor(),
        EditorState.allowMultipleSelections.of(true),
        indentOnInput(),
        bracketMatching(),
        closeBrackets(),
        // pops up while typing; the sources decide when (completions.ts)
        autocompletion(),
        rectangularSelection(),
        crosshairCursor(),
        highlightActiveLine(),
        highlightSelectionMatches(),
        // the current match in the middle, as in the viewers' find bar
        search({ top: true, scrollToMatch: (range) => EditorView.scrollIntoView(range, { y: "center" }) }),
        Prec.highest(
          keymap.of([
            {
              key: "Mod-s",
              preventDefault: true,
              run: () => {
                cb.current.onSave?.();
                return true;
              },
            },
            {
              key: "Escape",
              run: (view) => {
                if (completionStatus(view.state) && closeCompletion(view)) return true;
                if (searchPanelOpen(view.state)) {
                  closeSearchPanel(view);
                  return true;
                }
                return cb.current.onEscape?.() ?? false;
              },
            },
          ]),
        ),
        keymap.of([
          ...closeBracketsKeymap,
          ...defaultKeymap,
          ...searchKeymap,
          ...historyKeymap,
          ...foldKeymap,
          ...completionKeymap,
          indentWithTab,
        ]),
        EditorView.contentAttributes.of({ "aria-label": init.label }),
        c.lang.of([langExtension(init.lang), completionSources(init.lang, env.current)]),
        c.theme.of(themeExtension(init.dark, codeThemePref.get())),
        c.wrap.of(init.wrap ? EditorView.lineWrapping : []),
        EditorView.updateListener.of((u) => {
          if (u.docChanged) cb.current.onDocChange?.();
        }),
        EditorView.domEventHandlers({
          paste(e, view) {
            const files = fileList(e.clipboardData?.files);
            if (!files.length || !cb.current.onFiles) return false;
            if (cb.current.onFiles(files, view.state.selection.main.head)) {
              e.preventDefault();
              return true;
            }
            return false;
          },
          drop(e, view) {
            const files = fileList(e.dataTransfer?.files);
            if (!files.length) return false;
            e.preventDefault();
            e.stopPropagation();
            const pos = view.posAtCoords({ x: e.clientX, y: e.clientY });
            cb.current.onFiles?.(files, pos);
            return true;
          },
          scroll(_e, view) {
            const s = view.scrollDOM;
            const max = s.scrollHeight - s.clientHeight;
            cb.current.onScrollFraction?.(max > 0 ? s.scrollTop / max : 0);
            return false;
          },
        }),
      ],
    });
    const view = new EditorView({ state, parent: host });
    viewRef.current = view;
    cb.current.onReady?.();
    return () => {
      view.destroy();
      viewRef.current = null;
    };
  }, []);

  // Find while editing is CodeMirror's search panel (searchKeymap, inside the editor). The same
  // shortcuts with the focus elsewhere in the page (the preview), and the desktop Edit menu, open
  // or drive that panel too; the page's find bar (components/find/) stays off meanwhile.
  const [echo] = useState(() => menuEchoFilter());
  const findAct = useCallback((action: FindAction) => {
    const view = viewRef.current;
    if (!view) return;
    if (action === "open") openSearchPanel(view);
    else if (action === "next") findNext(view);
    else findPrevious(view);
  }, []);
  useHotkey(
    useCallback(
      (e: KeyboardEvent) => {
        const action = findKeyAction(e, isMacPlatform());
        const view = viewRef.current;
        if (!action || !view) return;
        echo.key(action);
        // inside the editor CodeMirror's keymap runs; other text fields keep their keys
        if (e.defaultPrevented || view.dom.contains(e.target as Node) || isTypingTarget(e.target)) return;
        e.preventDefault();
        findAct(action);
      },
      [echo, findAct],
    ),
    { capture: true },
  );
  useWindowEvent(
    FIND_EVENT,
    useCallback(
      (e: Event) => {
        const action = (e as CustomEvent<unknown>).detail;
        if ((action === "open" || action === "next" || action === "prev") && echo.menu(action)) findAct(action);
      },
      [echo, findAct],
    ),
  );

  useEffect(() => {
    viewRef.current?.dispatch({ effects: comps.current.lang.reconfigure([langExtension(lang), completionSources(lang, env.current)]) });
  }, [lang]);
  useEffect(() => {
    viewRef.current?.dispatch({ effects: comps.current.theme.reconfigure(themeExtension(dark, codeTheme)) });
  }, [dark, codeTheme]);
  useEffect(() => {
    viewRef.current?.dispatch({ effects: comps.current.wrap.reconfigure(wrap ? EditorView.lineWrapping : []) });
  }, [wrap]);

  useImperativeHandle(
    handleRef,
    (): CodeEditorHandle => ({
      getText: () => viewRef.current?.state.sliceDoc() ?? "",
      getDoc: () => viewRef.current?.state.doc ?? null,
      textOf: (doc) => doc.sliceString(0, doc.length, viewRef.current?.state.lineBreak ?? "\n"),
      isSame: (a, b) => (a && b ? a === b || a.eq(b) : a === b),
      setText: (text) => {
        const view = viewRef.current;
        if (!view) return;
        view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: text } });
      },
      equals: (text) => {
        const view = viewRef.current;
        if (!view) return true;
        const sep = view.state.lineBreak;
        return view.state.doc.eq(Text.of(text.split(sep === "\n" ? /\r\n?|\n/ : sep)));
      },
      focus: () => viewRef.current?.focus(),
      openSearch: () => {
        const view = viewRef.current;
        if (view) openSearchPanel(view);
      },
      gotoLine: (line, col = 1) => {
        const view = viewRef.current;
        if (!view) return;
        const l = view.state.doc.line(Math.max(1, Math.min(line, view.state.doc.lines)));
        const pos = Math.min(l.to, l.from + Math.max(0, col - 1));
        view.dispatch({ selection: EditorSelection.cursor(pos), effects: EditorView.scrollIntoView(pos, { y: "center" }) });
        view.focus();
      },
      insertAt: (pos, raw, block = false) => {
        const view = viewRef.current;
        if (!view) return;
        let at = pos ?? view.state.selection.main.head;
        let text = raw;
        if (block) {
          // Put the text in its own paragraph: after the paragraph at the cursor (never splitting
          // a sentence or a hard-wrapped paragraph), or on the blank line the cursor is on.
          const doc = view.state.doc;
          let line = doc.lineAt(at);
          if (line.text.trim()) {
            while (line.number < doc.lines && doc.line(line.number + 1).text.trim()) line = doc.line(line.number + 1);
            at = line.to;
            text = `\n\n${raw}${line.number === doc.lines ? "\n" : ""}`;
          } else {
            at = line.from;
            const prevBlank = line.number === 1 || !doc.line(line.number - 1).text.trim();
            const nextBlank = line.number === doc.lines || !doc.line(line.number + 1).text.trim();
            text = `${prevBlank ? "" : "\n"}${raw}${nextBlank ? "" : "\n"}`;
          }
        }
        view.dispatch({
          changes: { from: at, insert: text },
          selection: EditorSelection.cursor(at + text.length),
          scrollIntoView: true,
        });
        view.focus();
      },
      cursor: () => viewRef.current?.state.selection.main.head ?? 0,
      scrollFraction: () => {
        const s = viewRef.current?.scrollDOM;
        if (!s) return 0;
        const max = s.scrollHeight - s.clientHeight;
        return max > 0 ? s.scrollTop / max : 0;
      },
    }),
    [],
  );

  return <div ref={hostRef} className="h-full min-h-0 overflow-hidden [&_.cm-editor]:h-full" />;
}
