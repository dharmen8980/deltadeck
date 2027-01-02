"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { EditorPaneHandle } from "@/components/editor/editor-pane";
import type { FileInfo } from "@/lib/api";
import { forgetFile } from "@/lib/files/file-cache";
import type { EditSession } from "@/lib/shell/edit-session";

/** The "save changes?" prompt: what runs after it, and the file being left. */
export interface UnsavedPrompt {
  proceed: () => void;
  leaving: string;
}

/** The open edit session of the shell: the file, its unsaved state, the editor handle and the
 * unsaved-changes prompt. Refs mirror the state for event handlers. */
export function useEditSession({
  expectOwnWrite,
  bumpReload,
}: {
  expectOwnWrite: (path: string, mtime: number) => void;
  bumpReload: () => void;
}) {
  const [edit, setEdit] = useState<EditSession | null>(null);
  const [dirty, setDirtyState] = useState(false);
  const dirtyRef = useRef(false);
  const editRef = useRef(edit);
  const editorRef = useRef<EditorPaneHandle>(null);
  const sessionSeq = useRef(0);
  const [unsaved, setUnsaved] = useState<UnsavedPrompt | null>(null);
  const [savingForExit, setSavingForExit] = useState(false);
  const [pendingEdit, setPendingEdit] = useState<string | null>(null);
  useEffect(() => {
    editRef.current = edit;
  });

  const setDirty = useCallback((d: boolean) => {
    dirtyRef.current = d;
    setDirtyState(d);
  }, []);

  /** A new session for `file` (a fresh editor: the session number is its key). */
  const begin = useCallback(
    (file: FileInfo) => {
      sessionSeq.current += 1;
      setDirty(false);
      setEdit({ path: file.path, session: sessionSeq.current, file });
    },
    [setDirty],
  );

  const exitEdit = useCallback(() => {
    // A save from the editor is the user's own change: no "changed since viewed" for it.
    const e = editRef.current;
    if (e) {
      expectOwnWrite(e.path, e.file.mtime);
      forgetFile(e.path);
    }
    setEdit(null);
    setDirty(false);
    bumpReload();
  }, [setDirty, expectOwnWrite, bumpReload]);

  const requestExit = useCallback(() => {
    if (!editRef.current) return;
    if (!dirtyRef.current) exitEdit();
    else setUnsaved({ proceed: () => undefined, leaving: editRef.current.path });
  }, [exitEdit]);

  const resolveUnsaved = async (choice: "save" | "discard") => {
    const u = unsaved;
    if (!u) return;
    if (choice === "save") {
      setSavingForExit(true);
      const ok = (await editorRef.current?.save()) ?? false;
      setSavingForExit(false);
      if (!ok) {
        // The editor shows why (conflict, invalid JSON, ...); stay here.
        setUnsaved(null);
        return;
      }
    }
    setUnsaved(null);
    exitEdit();
    u.proceed();
  };

  /** The prompt was dismissed (not while saving): stay, and forget a pending open-in-editor. */
  const dismissUnsaved = () => {
    if (savingForExit) return;
    setUnsaved(null);
    setPendingEdit(null);
  };

  return {
    edit,
    setEdit,
    dirty,
    setDirty,
    dirtyRef,
    editRef,
    editorRef,
    begin,
    exitEdit,
    requestExit,
    unsaved,
    setUnsaved,
    savingForExit,
    resolveUnsaved,
    dismissUnsaved,
    pendingEdit,
    setPendingEdit,
  };
}

export type EditSessionState = ReturnType<typeof useEditSession>;
