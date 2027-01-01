"use client";

import { useEffect, useRef, useState, type ClipboardEvent, type RefObject } from "react";
import { toTsv } from "@/lib/util/tsv";
import type { DisplayRow } from "./use-table-find";

/**
 * Copying the preview table: only a window of rows is in the DOM, so Cmd/Ctrl+A in the table
 * selects all of it (`all`) and a selection reaching past the rendered rows (an end in a spacer,
 * or one whose row was unmounted and moved to the body) copies the whole page, in display order,
 * as TSV. Returns the copy handler and the spacer rows' refs.
 */
export function useTableCopy(
  ref: RefObject<HTMLDivElement | null>,
  bodyRef: RefObject<HTMLTableSectionElement | null>,
  labels: string[],
  display: DisplayRow[],
  width: number,
) {
  const [all, setAll] = useState(false);
  const topSpacer = useRef<HTMLTableRowElement>(null);
  const bottomSpacer = useRef<HTMLTableRowElement>(null);
  useEffect(() => {
    const clear = () => setAll(false);
    const onKey = (e: KeyboardEvent) => {
      const root = ref.current;
      if (!root || e.defaultPrevented) return;
      if (e.key === "Escape") {
        if (all) {
          document.getSelection()?.removeAllRanges();
          clear();
        }
        return;
      }
      if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey || e.key.toLowerCase() !== "a") return;
      const active = document.activeElement;
      // typing somewhere (the find bar) selects its own text
      if (active instanceof HTMLElement && (active.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName))) return;
      const anchor = document.getSelection()?.anchorNode;
      if (!(active && active !== document.body && root.contains(active)) && !(anchor && root.contains(anchor))) return;
      e.preventDefault();
      // the native selection is the cue; rows rendered later fall inside it too
      document.getSelection()?.selectAllChildren(root);
      setAll(true);
    };
    // a click, or the selection changed to anything but the whole table
    const onSelection = () => {
      const sel = document.getSelection();
      if (!sel || sel.isCollapsed || sel.anchorNode !== ref.current) clear();
    };
    document.addEventListener("keydown", onKey);
    if (all) {
      document.addEventListener("mousedown", clear);
      document.addEventListener("selectionchange", onSelection);
    }
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", clear);
      document.removeEventListener("selectionchange", onSelection);
    };
  }, [all, ref]);
  const onCopy = (e: ClipboardEvent<HTMLDivElement>) => {
    const sel = document.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    let full = all;
    if (!full && !sel.isCollapsed) {
      const r = sel.getRangeAt(0);
      const body = bodyRef.current;
      full =
        (body !== null && (sel.anchorNode === body || sel.focusNode === body)) ||
        [topSpacer.current, bottomSpacer.current].some((s) => s !== null && r.intersectsNode(s));
    }
    if (!full) return;
    e.clipboardData.setData("text/plain", toTsv(labels, display.map((row) => row.original), width));
    e.preventDefault();
  };
  return { onCopy, topSpacer, bottomSpacer };
}
