"use client";

import { useEffect, useRef, type RefObject } from "react";
import { useFindId, useFindSource } from "@/components/find/use-find-source";
import { copyWithoutMarks } from "@/lib/diff/code-marks-dom";
import type { LineMarks } from "@/lib/diff/line-marks";
import { lineAtViewportTop } from "@/lib/find/skip";
import { selectedSource, type LineView } from "@/lib/highlight/code-lines-dom";

// The find source and the copy handler of a CodeLines view (components/viewers/code/code-lines.tsx),
// which renders its lines outside React (LineView).

/**
 * Find in the file (components/find/): the whole text; a match in a line without its text
 * brings that line to the screen (ensureLine), then it is highlighted there.
 */
export function useCodeLinesFind(ref: RefObject<HTMLDivElement | null>, view: RefObject<LineView | null>, code: string, update: () => void) {
  const findId = useFindId();
  const findText = useRef({ code, version: 0 });
  const findChanged = useFindSource(
    () => ({
      kind: "lines",
      root: () => ref.current,
      key: () => `${findId}:${findText.current.version}`,
      text: () => ({ text: findText.current.code }),
      lines: () => {
        const v = view.current;
        return (n) => (v && v.filled.has(n - 1) ? v.els[n - 1] : null);
      },
      lineAtTop: (root) => {
        const el = lineAtViewportTop(root, ".line[data-line]") as HTMLElement | null;
        return el ? Number(el.dataset.line) : null;
      },
      ensureLine: async (n) => {
        const v = view.current;
        const el = v?.els[n - 1];
        if (!v || !el) return;
        v.pinned = new Set([n - 1]);
        el.scrollIntoView({ block: "center" });
        update();
      },
    }),
    [findId],
  );
  useEffect(() => {
    if (findText.current.code === code) return;
    findText.current = { code, version: findText.current.version + 1 };
    findChanged();
  }, [code, findChanged]);
}

/**
 * Copying never takes the marks' labels or the removed lines along, and takes the lines
 * without their text from the source. On the document, as Cmd+A selects from outside the
 * code: a selection taking in lines without their text copies just the code.
 */
export function useCodeLinesCopy(ref: RefObject<HTMLDivElement | null>, view: RefObject<LineView | null>, marks: LineMarks | null) {
  const marksRef = useRef(marks);
  useEffect(() => {
    marksRef.current = marks;
  });
  useEffect(() => {
    const onCopy = (e: ClipboardEvent) => {
      const root = ref.current;
      const v = view.current;
      const sel = document.getSelection();
      if (!root || !v || !e.clipboardData || !sel || sel.rangeCount === 0 || !sel.getRangeAt(0).intersectsNode(root)) return;
      const text = selectedSource(v, sel) ?? (marksRef.current ? copyWithoutMarks(root, sel) : null);
      if (text === null) return;
      e.clipboardData.setData("text/plain", text);
      e.preventDefault();
    };
    document.addEventListener("copy", onCopy);
    return () => document.removeEventListener("copy", onCopy);
  }, [ref, view]);
}
