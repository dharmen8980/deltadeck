"use client";

import { useCallback, useState, type RefObject } from "react";
import { flushSync } from "react-dom";
import { toast } from "sonner";
import { ownMoves } from "@/components/editor/edit-context";
import type { ChangeTracker } from "@/hooks/changes/use-change-tracker";
import type { EditSessionState } from "@/hooks/shell/use-edit-session";
import { useEvents, type EventsStatus } from "@/hooks/use-events";
import { navigate } from "@/hooks/use-route";
import { api, hasStatus, HTTP, type AppConfig, type ChangeEvent, type HidingState } from "@/lib/api";
import { forgetAllFiles, forgetFile, forgetFileInfo } from "@/lib/files/file-cache";
import { loadFileInfo } from "@/lib/files/load-file-info";
import { emitHiddenChanged } from "@/lib/hiding/events";
import { movedSession } from "@/lib/shell/edit-session";
import { openFileChange, touchedPaths } from "@/lib/shell/live-event";

interface LiveEventDeps {
  refresh: () => void;
  bumpReload: () => void;
  changes: Pick<ChangeTracker, "rename" | "resync" | "onSeenEvent">;
  session: Pick<EditSessionState, "editRef" | "editorRef" | "dirtyRef" | "setEdit">;
  refs: { pathRef: RefObject<string>; hashRef: RefObject<string>; configRef: RefObject<AppConfig | null> };
  setConfig: (c: AppConfig) => void;
  onHidingEvent: (state: HidingState) => void;
  reloadIntoNewRoot: () => void;
}

/** The live event stream: reloads and follows the open file (moved, added, deleted, modified),
 * tells the editor about changes on disk, resyncs after a reconnect and follows a folder switch.
 * `deletedPath` is the open file once it was deleted on disk. */
export function useLiveEvents({
  refresh,
  bumpReload,
  changes,
  session,
  refs,
  setConfig,
  onHidingEvent,
  reloadIntoNewRoot,
}: LiveEventDeps): { liveStatus: EventsStatus; deletedPath: string | null } {
  const { rename: renameChanges, resync: resyncChanges, onSeenEvent } = changes;
  const { editRef, editorRef, dirtyRef, setEdit } = session;
  const { pathRef, hashRef, configRef } = refs;
  const [deletedPath, setDeletedPath] = useState<string | null>(null);

  const onChange = useCallback(
    (ev: ChangeEvent) => {
      refresh();
      // Before any reload below: a viewer reloading must not find the old text in the cache.
      for (const p of touchedPaths(ev)) forgetFile(p);
      if (ev.hidden_changed) {
        forgetFileInfo();
        emitHiddenChanged();
      }
      // Before any navigation: following a rename is not leaving the file.
      for (const r of ev.renames) renameChanges(r.from, r.to);
      const cur = pathRef.current;
      if (!cur) return;
      const editing = editRef.current && editRef.current.path === cur ? editorRef.current : null;
      // Renames are inferred server-side (same size, mtime and name); no client guessing.
      const change = openFileChange(ev, cur);
      if (change?.type === "renamed") {
        const to = change.to;
        if (!ownMoves.has(cur)) toast.info("The open file was moved", { description: `${cur} → ${to}` });
        // Commit the editor's new path before the route changes so the session survives.
        if (editRef.current?.path === cur) flushSync(() => setEdit((e) => (e ? movedSession(e, to, cur) : e)));
        navigate(to, { replace: true, hash: hashRef.current || undefined, force: true });
        return;
      }
      if (change?.type === "added") {
        setDeletedPath(null);
        bumpReload();
        editing?.externalChange("added");
        return;
      }
      if (change?.type === "deleted") {
        const gone = () => {
          if (pathRef.current !== cur) return;
          if (editing) editing.externalChange("deleted");
          else setDeletedPath(cur);
        };
        if (!ev.hidden_changed) {
          gone();
          return;
        }
        // A .gitignore change or a hide rule can hide the open file without deleting it: still there, reload it.
        loadFileInfo(cur, Boolean(configRef.current?.reveal_enabled)).then(
          () => {
            if (pathRef.current === cur && !editing) bumpReload();
          },
          (e: unknown) => {
            if (hasStatus(e, HTTP.NOT_FOUND)) gone();
          },
        );
        return;
      }
      if (change?.type === "modified") {
        bumpReload();
        editing?.externalChange("modified");
      }
    },
    [refresh, renameChanges, bumpReload, editRef, editorRef, setEdit, pathRef, hashRef, configRef],
  );
  /** Follow a folder switch from another tab, or a restart with another / no folder. */
  const checkRoot = useCallback(() => {
    api
      .config()
      .then((c) => {
        const prev = configRef.current;
        if (!prev) {
          if (c.no_root) reloadIntoNewRoot();
          else setConfig(c);
          return;
        }
        if (!c.no_root && (c.root_path ?? null) === (prev.root_path ?? null)) return;
        if (editRef.current && dirtyRef.current) {
          toast.warning("The folder was switched in another window", {
            id: "root-switched", // checked on every reconnect attempt: show it once
            description: "Your unsaved edits can no longer be saved here. Copy them, then reload.",
            duration: Infinity,
            action: { label: "Reload", onClick: reloadIntoNewRoot },
          });
        } else reloadIntoNewRoot();
      })
      .catch(() => undefined);
  }, [reloadIntoNewRoot, configRef, setConfig, editRef, dirtyRef]);
  const onReconnect = useCallback(() => {
    forgetAllFiles();
    refresh();
    bumpReload();
    // Changes may have been missed while disconnected: let the editor compare with the disk.
    if (editRef.current) editorRef.current?.externalChange("modified");
    resyncChanges();
    emitHiddenChanged();
    // The stream also drops when the folder is switched (from another tab): follow it.
    checkRoot();
  }, [refresh, checkRoot, resyncChanges, bumpReload, editRef, editorRef]);
  // A stream that keeps failing (409 with no folder selected) never reopens: re-check there too.
  const liveStatus = useEvents(onChange, onReconnect, checkRoot, onSeenEvent, onHidingEvent);


  return { liveStatus, deletedPath };
}
