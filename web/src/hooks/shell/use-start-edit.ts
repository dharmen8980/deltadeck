"use client";

import { useCallback, useEffect, type RefObject } from "react";
import { isRevealConfirmed, useRevealConfirmed } from "@/components/hiding/protected-file";
import type { EditSessionState } from "@/hooks/shell/use-edit-session";
import type { FileInfo } from "@/lib/api";
import { isEditable } from "@/lib/edit/editor-lang";
import { showsSession } from "@/lib/shell/edit-session";

interface StartEditDeps {
  session: Pick<EditSessionState, "edit" | "begin">;
  file: FileInfo | null | undefined;
  routePath: string;
  pathRef: RefObject<string>;
  editEnabled: boolean;
  editMax: number;
  deleted: boolean;
}

/** Whether the editor is shown, and starting it: `editAction` (the header's Edit and Cmd/Ctrl+I) is
 * set only when Edit is offered (a protected .env after "Show contents"). */
export function useStartEdit({ session, file, routePath, pathRef, editEnabled, editMax, deleted }: StartEditDeps) {
  const { edit, begin } = session;
  const showEditor = edit !== null && showsSession(edit, routePath);
  // A protected .env offers Edit only after "Show contents", so Edit never skips that confirmation.
  const revealConfirmed = useRevealConfirmed(file?.path);
  const protectedGate = file?.hidden !== "deny" || revealConfirmed;

  const startEdit = useCallback(() => {
    const f = file;
    if (!editEnabled || !f || !isEditable(f, editMax) || f.path !== pathRef.current) return;
    if (f.hidden === "deny" && !isRevealConfirmed(f.path)) return;
    begin(f);
  }, [editEnabled, editMax, file, begin, pathRef]);

  const editAction =
    editEnabled && !showEditor && !deleted && protectedGate && isEditable(file, editMax) && file?.path === routePath
      ? startEdit
      : undefined;
  return { showEditor, startEdit, editAction };
}

/** A file created from the UI opens straight in the editor once its info has loaded. */
export function usePendingEdit(
  session: Pick<EditSessionState, "edit" | "pendingEdit" | "setPendingEdit">,
  routePath: string,
  file: FileInfo | null | undefined,
  startEdit: () => void,
) {
  const { edit, pendingEdit, setPendingEdit } = session;
  useEffect(() => {
    if (!pendingEdit || routePath !== pendingEdit || file?.path !== pendingEdit) return;
    setPendingEdit(null);
    if (!edit) startEdit();
  }, [pendingEdit, routePath, file, edit, startEdit, setPendingEdit]);
}
