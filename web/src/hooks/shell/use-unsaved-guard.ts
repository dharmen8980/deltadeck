"use client";

import { useCallback, useEffect, useRef } from "react";
import { setNavigationGuard } from "@/hooks/use-route";
import { useWindowEvent } from "@/hooks/use-window-event";
import { basename } from "@/lib/files/paths";
import { reloadHome } from "@/lib/roots/reload-home";
import { documentTitle, showsSession } from "@/lib/shell/edit-session";
import type { EditSessionState } from "@/hooks/shell/use-edit-session";

/** Keeps unsaved edits from being lost: the tab title's dot, the in-app navigation guard, the tab's
 * beforeunload prompt, a forced route change ending the session, and the folder-switch confirm. */
export function useUnsavedGuard(session: EditSessionState, routePath: string, rootName: string | null | undefined) {
  const { edit, dirty, dirtyRef, editRef, exitEdit, setUnsaved } = session;
  /** set right before a deliberate reload into another folder (skips the beforeunload prompt) */
  const leavingRef = useRef(false);

  /** Unsaved edits are lost on a folder switch: ask first. */
  const confirmLeave = useCallback(() => {
    const e = editRef.current;
    if (!e || !dirtyRef.current) return true;
    return window.confirm(`${basename(e.path)} has unsaved changes. Switch folders and discard them?`);
  }, [editRef, dirtyRef]);
  const onLeave = useCallback(() => {
    leavingRef.current = true;
  }, []);
  const reloadIntoNewRoot = useCallback(() => {
    leavingRef.current = true;
    reloadHome();
  }, []);

  useEffect(() => {
    document.title = documentTitle(routePath, rootName, !!edit && dirty);
  }, [routePath, rootName, edit, dirty]);

  // While editing: guard in-app navigation, and the tab itself when there are unsaved changes.
  const isEditing = edit !== null;
  useEffect(() => {
    if (!isEditing) return;
    return setNavigationGuard((proceed) => {
      if (!dirtyRef.current) {
        exitEdit();
        return true;
      }
      setUnsaved({ proceed, leaving: editRef.current?.path ?? "" });
      return false;
    });
  }, [isEditing, exitEdit, dirtyRef, editRef, setUnsaved]);
  useWindowEvent(
    "beforeunload",
    useCallback((e: BeforeUnloadEvent) => {
      if (leavingRef.current) return;
      e.preventDefault();
      e.returnValue = "";
    }, []),
    { enabled: !!edit && dirty },
  );

  // If the route moved away from the edited file without the guard (forced), drop the session.
  useEffect(() => {
    if (edit && !showsSession(edit, routePath)) exitEdit();
  }, [edit, routePath, exitEdit]);

  return { confirmLeave, onLeave, reloadIntoNewRoot };
}
