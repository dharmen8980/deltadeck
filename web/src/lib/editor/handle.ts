// The imperative handle the editor pane drives CodeMirror through (imported only inside the lazy
// editor chunk; the pane imports the type alone).

import { openSearchPanel } from "@codemirror/search";
import { EditorSelection, Text } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { scrollFractionOf } from "./setup";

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

/**
 * Where and what to insert so `raw` is its own paragraph: after the paragraph at `at` (never
 * splitting a sentence or a hard-wrapped paragraph), or on the blank line `at` is on.
 */
function blockInsert(doc: Text, at: number, raw: string): { at: number; text: string } {
  let line = doc.lineAt(at);
  if (line.text.trim()) {
    while (line.number < doc.lines && doc.line(line.number + 1).text.trim()) line = doc.line(line.number + 1);
    return { at: line.to, text: `\n\n${raw}${line.number === doc.lines ? "\n" : ""}` };
  }
  const prevBlank = line.number === 1 || !doc.line(line.number - 1).text.trim();
  const nextBlank = line.number === doc.lines || !doc.line(line.number + 1).text.trim();
  return { at: line.from, text: `${prevBlank ? "" : "\n"}${raw}${nextBlank ? "" : "\n"}` };
}

export function createEditorHandle(getView: () => EditorView | null): CodeEditorHandle {
  return {
    getText: () => getView()?.state.sliceDoc() ?? "",
    getDoc: () => getView()?.state.doc ?? null,
    textOf: (doc) => doc.sliceString(0, doc.length, getView()?.state.lineBreak ?? "\n"),
    isSame: (a, b) => (a && b ? a === b || a.eq(b) : a === b),
    setText: (text) => {
      const view = getView();
      if (!view) return;
      view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: text } });
    },
    equals: (text) => {
      const view = getView();
      if (!view) return true;
      const sep = view.state.lineBreak;
      return view.state.doc.eq(Text.of(text.split(sep === "\n" ? /\r\n?|\n/ : sep)));
    },
    focus: () => getView()?.focus(),
    openSearch: () => {
      const view = getView();
      if (view) openSearchPanel(view);
    },
    gotoLine: (line, col = 1) => {
      const view = getView();
      if (!view) return;
      const l = view.state.doc.line(Math.max(1, Math.min(line, view.state.doc.lines)));
      const pos = Math.min(l.to, l.from + Math.max(0, col - 1));
      view.dispatch({ selection: EditorSelection.cursor(pos), effects: EditorView.scrollIntoView(pos, { y: "center" }) });
      view.focus();
    },
    insertAt: (pos, raw, block = false) => {
      const view = getView();
      if (!view) return;
      const head = pos ?? view.state.selection.main.head;
      const { at, text } = block ? blockInsert(view.state.doc, head, raw) : { at: head, text: raw };
      view.dispatch({
        changes: { from: at, insert: text },
        selection: EditorSelection.cursor(at + text.length),
        scrollIntoView: true,
      });
      view.focus();
    },
    cursor: () => getView()?.state.selection.main.head ?? 0,
    scrollFraction: () => {
      const s = getView()?.scrollDOM;
      return s ? scrollFractionOf(s) : 0;
    },
  };
}
