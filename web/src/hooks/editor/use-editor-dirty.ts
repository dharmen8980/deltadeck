"use client";

import { useCallback, useRef, useState, type RefObject } from "react";
import type { Text } from "@codemirror/state";
import type { CodeEditorHandle } from "@/lib/editor/handle";

/**
 * The unsaved-changes guard: the editor is dirty while its document differs from the last clean
 * one (loaded, saved or reloaded). A deleted file alone does not make it dirty (the banner offers
 * to recreate it). The caller hears every change through `onDirtyChange`.
 */
export function useEditorDirty(editorRef: RefObject<CodeEditorHandle | null>, onDirtyChange: (dirty: boolean) => void) {
  const [dirty, setDirty] = useState(false);
  const dirtyRef = useRef(false);
  const cleanDocRef = useRef<Text | null>(null);

  /** the document differs from the clean one (false before the editor exists) */
  const hasEdits = useCallback((): boolean => {
    const ed = editorRef.current;
    return ed ? !ed.isSame(ed.getDoc(), cleanDocRef.current) : false;
  }, [editorRef]);

  const updateDirty = useCallback(() => {
    if (!editorRef.current) return;
    const d = hasEdits();
    if (d !== dirtyRef.current) {
      dirtyRef.current = d;
      setDirty(d);
      onDirtyChange(d);
    }
  }, [editorRef, hasEdits, onDirtyChange]);

  const markClean = useCallback(
    (doc: Text | null) => {
      cleanDocRef.current = doc;
      updateDirty();
    },
    [updateDirty],
  );

  return { dirty, hasEdits, updateDirty, markClean };
}
