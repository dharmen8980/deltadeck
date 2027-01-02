"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { errorMessage } from "@/lib/api";
import { LIVE_TEXT_DEBOUNCE_MS } from "@/lib/edit/constants";
import { loadEditable, type EditableText } from "@/lib/edit/load-for-edit";
import type { CodeEditorHandle } from "@/lib/editor/handle";
import type { EditorBase, SaveTracker } from "./types";

/**
 * One edit session's shared state: the exact bytes loaded once (the path may later change through
 * a rename), the base version, the missing-on-disk flag, the debounced live text (preview, JSON
 * check) and the save bookkeeping. Refs mirror what async callbacks read.
 */
export function useEditorSession(path: string, maxBytes: number, secret: boolean) {
  const secretRef = useRef(secret);
  const [loaded, setLoaded] = useState<EditableText | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [missing, setMissingState] = useState(false);
  const [liveText, setLiveText] = useState<string>("");

  const editorRef = useRef<CodeEditorHandle>(null);
  const baseRef = useRef<EditorBase>({ sha256: null, text: "" });
  const trackRef = useRef<SaveTracker>({ saving: false, gen: 0, ownShas: new Set(), pendingCheck: null });
  const missingRef = useRef(false);
  const pathRef = useRef(path);
  const maxBytesRef = useRef(maxBytes);
  const liveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    pathRef.current = path;
    maxBytesRef.current = maxBytes;
    missingRef.current = missing;
  });

  const setMissing = useCallback((m: boolean) => {
    setMissingState(m);
    missingRef.current = m;
  }, []);
  const setBase = useCallback((t: EditorBase) => {
    baseRef.current = { sha256: t.sha256, text: t.text };
  }, []);
  /** the file as it is on disk now */
  const readDisk = useCallback(
    (path = pathRef.current) => loadEditable(path, undefined, maxBytesRef.current, secretRef.current),
    [],
  );

  useEffect(() => {
    const ctrl = new AbortController();
    loadEditable(pathRef.current, ctrl.signal, maxBytesRef.current, secretRef.current)
      .then((t) => {
        baseRef.current = { sha256: t.sha256, text: t.text };
        setLiveText(t.text);
        setLoaded(t);
      })
      .catch((e) => {
        if ((e as Error).name !== "AbortError") setLoadError(errorMessage(e));
      });
    return () => ctrl.abort();
  }, []);

  /** the preview and JSON check follow the editor after a pause in typing */
  const scheduleLiveText = useCallback(() => {
    if (liveTimer.current) clearTimeout(liveTimer.current);
    liveTimer.current = setTimeout(() => {
      const t = editorRef.current?.getText();
      if (t !== undefined) setLiveText(t);
    }, LIVE_TEXT_DEBOUNCE_MS);
  }, []);
  useEffect(
    () => () => {
      if (liveTimer.current) clearTimeout(liveTimer.current);
    },
    [],
  );

  return {
    editorRef,
    baseRef,
    trackRef,
    pathRef,
    maxBytesRef,
    missingRef,
    loaded,
    loadError,
    missing,
    setMissing,
    liveText,
    setLiveText,
    setBase,
    readDisk,
    scheduleLiveText,
  };
}

export type EditorSession = ReturnType<typeof useEditorSession>;
