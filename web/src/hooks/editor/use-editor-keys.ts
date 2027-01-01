"use client";

import { useCallback } from "react";
import { useHotkey } from "@/hooks/use-hotkey";
import { isTypingTarget } from "@/lib/keys/keys";

/** open layers that handle this Esc themselves (checked in the capture phase, before they close) */
const ESC_OWNERS =
  "[role=dialog]:not([data-state=closed]), [role=alertdialog]:not([data-state=closed]), [role=menu]:not([data-state=closed]), [data-radix-popper-content-wrapper]:not(:has([role=tooltip])):not(:has([data-state=closed])), .cm-search";

/**
 * Page-wide editor keys: Cmd/Ctrl-S saves from anywhere while editing (CodeMirror handles it
 * itself when focused), and Esc leaves the editor from anywhere (toolbar, body after a dialog
 * closed), not only from inside CodeMirror, which handles its own Esc (search panel first, then
 * onEscape).
 */
export function useEditorKeys(save: () => void, onExit: () => void): void {
  useHotkey(
    useCallback(
      (e: KeyboardEvent) => {
        if (e.defaultPrevented) return;
        if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === "s") {
          e.preventDefault();
          save();
        }
      },
      [save],
    ),
  );

  useHotkey(
    useCallback(
      (e: KeyboardEvent) => {
        if (e.key !== "Escape" || e.defaultPrevented || e.isComposing) return;
        const t = e.target instanceof Element ? e.target : null;
        if (t?.closest(".cm-editor")) return;
        if (isTypingTarget(t) || t?.closest("[role=menu], [role=listbox]")) return;
        // capture phase: a dialog, menu or popover that is about to close on this Esc is still here
        if (document.querySelector(ESC_OWNERS)) return;
        e.preventDefault();
        onExit();
      },
      [onExit],
    ),
    { capture: true },
  );
}
