"use client";

import { useState, type RefObject } from "react";
import { findNext, findPrevious, openSearchPanel } from "@codemirror/search";
import type { EditorView } from "@codemirror/view";
import { useHotkey } from "@/hooks/use-hotkey";
import { useWindowEvent } from "@/hooks/use-window-event";
import { findKeyAction, menuEchoFilter } from "@/lib/find/keys";
import { FIND_EVENT, type FindAction } from "@/lib/find/registry";
import { isMacPlatform, isTypingTarget } from "@/lib/keys/keys";

/**
 * Find while editing is CodeMirror's search panel (searchKeymap, inside the editor). The same
 * shortcuts with the focus elsewhere in the page (the preview), and the desktop Edit menu, open
 * or drive that panel too; the page's find bar (components/find/) stays off meanwhile.
 */
export function useEditorGlobalKeys(viewRef: RefObject<EditorView | null>): void {
  const [find] = useState(() => {
    const echo = menuEchoFilter();
    const act = (action: FindAction) => {
      const view = viewRef.current;
      if (!view) return;
      if (action === "open") openSearchPanel(view);
      else if (action === "next") findNext(view);
      else findPrevious(view);
    };
    const onKey = (e: KeyboardEvent) => {
      const action = findKeyAction(e, isMacPlatform());
      const view = viewRef.current;
      if (!action || !view) return;
      echo.key(action);
      // inside the editor CodeMirror's keymap runs; other text fields keep their keys
      if (e.defaultPrevented || view.dom.contains(e.target as Node) || isTypingTarget(e.target)) return;
      e.preventDefault();
      act(action);
    };
    const onMenu = (e: Event) => {
      const action = (e as CustomEvent<unknown>).detail;
      if ((action === "open" || action === "next" || action === "prev") && echo.menu(action)) act(action);
    };
    return { onKey, onMenu };
  });
  useHotkey(find.onKey, { capture: true });
  useWindowEvent(FIND_EVENT, find.onMenu);
}
