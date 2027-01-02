"use client";

import { useCallback, type Dispatch, type RefObject, type SetStateAction } from "react";
import { flushSync } from "react-dom";
import type { ChangeTracker } from "@/hooks/changes/use-change-tracker";
import type { EditSessionState } from "@/hooks/shell/use-edit-session";
import { navigate } from "@/hooks/use-route";
import { remapPath } from "@/lib/changes/change-rules";
import { forgetFile } from "@/lib/files/file-cache";
import { ancestors, dirname } from "@/lib/files/paths";
import { hasUnsavedUnder, movedSession } from "@/lib/shell/edit-session";
import { remappedExpanded, withExpanded } from "@/lib/shell/expanded";

interface FileOpsCallbackDeps {
  session: Pick<EditSessionState, "editRef" | "editorRef" | "dirtyRef" | "setEdit" | "setDirty" | "setPendingEdit">;
  changes: Pick<ChangeTracker, "rename" | "ownSave">;
  setExpanded: Dispatch<SetStateAction<Set<string>>>;
  pathRef: RefObject<string>;
  hashRef: RefObject<string>;
}

/** What the shell does after a file operation (move, delete, create, save) and what the file
 * operations ask it (unsaved edits under a path, the editor's text). */
export function useFileOpsCallbacks({ session, changes, setExpanded, pathRef, hashRef }: FileOpsCallbackDeps) {
  const { editRef, editorRef, dirtyRef, setEdit, setDirty, setPendingEdit } = session;
  const { rename: renameChanges, ownSave } = changes;

  const onSaved = useCallback(
    (path: string, saved: { mtime: number; size: number; text: string }) => {
      forgetFile(path);
      ownSave({ path, ...saved });
    },
    [ownSave],
  );

  const onMoved = useCallback(
    (from: string, to: string) => {
      renameChanges(from, to);
      const remap = (p: string) => remapPath(p, from, to);
      setExpanded((prev) => remappedExpanded(prev, from, to));
      const cur = pathRef.current;
      const next = remap(cur);
      if (next === null) return;
      const e = editRef.current;
      if (e) {
        const np = remap(e.path) ?? e.path;
        flushSync(() => setEdit((x) => (x ? movedSession(x, np) : x)));
      }
      navigate(next, { replace: true, force: true, hash: hashRef.current || undefined });
    },
    [renameChanges, setExpanded, pathRef, hashRef, editRef, setEdit],
  );
  const onRemoved = useCallback(
    (path: string) => {
      const cur = pathRef.current;
      if (cur !== path && !cur.startsWith(`${path}/`)) return;
      if (editRef.current) {
        setEdit(null);
        setDirty(false);
      }
      navigate(dirname(path), { force: true });
    },
    [setDirty, pathRef, editRef, setEdit],
  );
  const onCreated = useCallback(
    (path: string, isDir: boolean) => {
      if (isDir) {
        setExpanded((prev) => withExpanded(prev, [...ancestors(path), path]));
        navigate(path);
        return;
      }
      setPendingEdit(path);
      navigate(path);
    },
    [setExpanded, setPendingEdit],
  );
  const hasUnsaved = useCallback((path: string) => hasUnsavedUnder(editRef.current, dirtyRef.current, path), [editRef, dirtyRef]);
  const editorText = useCallback(
    (path: string) => (editRef.current?.path === path ? (editorRef.current?.getText() ?? null) : null),
    [editRef, editorRef],
  );

  return { onSaved, onMoved, onRemoved, onCreated, hasUnsaved, editorText };
}
