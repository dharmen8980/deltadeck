// The editor's fixed extensions: the basic setup, the keymaps and the paste/drop/scroll handlers
// (imported only inside the lazy editor chunk). Callbacks are read through `cb()` when an event
// fires, so the extensions are built once per view.

import {
  autocompletion,
  closeBrackets,
  closeBracketsKeymap,
  closeCompletion,
  completionKeymap,
  completionStatus,
} from "@codemirror/autocomplete";
import { defaultKeymap, history, historyKeymap, indentWithTab } from "@codemirror/commands";
import { bracketMatching, foldGutter, foldKeymap, indentOnInput } from "@codemirror/language";
import { closeSearchPanel, highlightSelectionMatches, search, searchKeymap, searchPanelOpen } from "@codemirror/search";
import { EditorState, Prec, type Extension } from "@codemirror/state";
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

export interface EditorCallbacks {
  onDocChange?: () => void;
  onSave?: () => void;
  /** Escape outside the search panel; return true when handled */
  onEscape?: () => boolean;
  /** Pasted/dropped files; return true when handled */
  onFiles?: (files: File[], pos: number | null) => boolean;
  onScrollFraction?: (fraction: number) => void;
}

type Callbacks = () => EditorCallbacks;

/** Gutters, history, folding, brackets, selection and search, in CodeMirror's basic-setup order. */
export function basicSetup(): Extension[] {
  return [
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
  ];
}

/** Mod-s saves and Escape closes the completion list, then the search panel, then asks the pane. */
export function editorKeymap(cb: Callbacks): Extension[] {
  return [
    Prec.highest(
      keymap.of([
        {
          key: "Mod-s",
          preventDefault: true,
          run: () => {
            cb().onSave?.();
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
            return cb().onEscape?.() ?? false;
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
  ];
}

const fileList = (list: FileList | null | undefined): File[] => (list ? Array.from(list) : []);

/** 0..1 position of the top visible line */
export function scrollFractionOf(s: HTMLElement): number {
  const max = s.scrollHeight - s.clientHeight;
  return max > 0 ? s.scrollTop / max : 0;
}

/** Document changes, pasted or dropped files, and scrolling, reported to the pane. */
export function editorEvents(cb: Callbacks): Extension[] {
  return [
    EditorView.updateListener.of((u) => {
      if (u.docChanged) cb().onDocChange?.();
    }),
    EditorView.domEventHandlers({
      paste(e, view) {
        const files = fileList(e.clipboardData?.files);
        const onFiles = cb().onFiles;
        if (!files.length || !onFiles) return false;
        if (onFiles(files, view.state.selection.main.head)) {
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
        cb().onFiles?.(files, pos);
        return true;
      },
      scroll(_e, view) {
        cb().onScrollFraction?.(scrollFractionOf(view.scrollDOM));
        return false;
      },
    }),
  ];
}
