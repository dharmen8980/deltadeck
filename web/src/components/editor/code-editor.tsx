"use client";

// CodeMirror 6 wrapper. Loaded lazily (only when someone enters edit mode), so
// the read-only viewer bundle does not grow.

import { useEffect, useImperativeHandle, useRef, type Ref } from "react";
import { Compartment, EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { useEditorGlobalKeys } from "@/hooks/editor/use-editor-global-keys";
import type { TreeResponse } from "@/lib/api";
import { codeThemePref, useCodeTheme } from "@/lib/highlight/code-theme-pref";
import type { EditorLang } from "@/lib/edit/editor-lang";
import { completionSources, type CompleteEnv } from "@/lib/editor/completions";
import { createEditorHandle, type CodeEditorHandle } from "@/lib/editor/handle";
import { themeExtension } from "@/lib/editor/highlight-styles";
import { langExtension } from "@/lib/editor/languages";
import { basicSetup, editorEvents, editorKeymap, type EditorCallbacks } from "@/lib/editor/setup";

export interface CodeEditorProps extends EditorCallbacks {
  initialText: string;
  crlf: boolean;
  lang: EditorLang;
  dark: boolean;
  wrap: boolean;
  label: string;
  /** the file being edited (root-relative) and the folder's tree, for completions */
  path?: string;
  tree?: TreeResponse | null;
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
    const callbacks = () => cb.current;
    const state = EditorState.create({
      doc: init.initialText,
      extensions: [
        ...(init.crlf ? [EditorState.lineSeparator.of("\r\n")] : []),
        ...basicSetup(),
        ...editorKeymap(callbacks),
        EditorView.contentAttributes.of({ "aria-label": init.label }),
        c.lang.of([langExtension(init.lang), completionSources(init.lang, env.current)]),
        c.theme.of(themeExtension(init.dark, codeThemePref.get())),
        c.wrap.of(init.wrap ? EditorView.lineWrapping : []),
        ...editorEvents(callbacks),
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

  useEditorGlobalKeys(viewRef);

  useEffect(() => {
    viewRef.current?.dispatch({ effects: comps.current.lang.reconfigure([langExtension(lang), completionSources(lang, env.current)]) });
  }, [lang]);
  useEffect(() => {
    viewRef.current?.dispatch({ effects: comps.current.theme.reconfigure(themeExtension(dark, codeTheme)) });
  }, [dark, codeTheme]);
  useEffect(() => {
    viewRef.current?.dispatch({ effects: comps.current.wrap.reconfigure(wrap ? EditorView.lineWrapping : []) });
  }, [wrap]);

  useImperativeHandle(handleRef, () => createEditorHandle(() => viewRef.current), []);

  return <div ref={hostRef} className="h-full min-h-0 overflow-hidden [&_.cm-editor]:h-full" />;
}
