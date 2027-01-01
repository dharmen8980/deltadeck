"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Text } from "@codemirror/state";
import { toast } from "sonner";
import { errorMessage, hasStatus, HTTP } from "@/lib/api";
import { editApi, sizeLimitLabel } from "@/lib/edit/edit-api";
import { jsonProblem, type JsonProblem } from "@/lib/edit/json-problem";
import type { EditableText } from "@/lib/edit/load-for-edit";
import { utf8Length } from "@/lib/edit/name-rules";
import { COMMON_MESSAGES } from "@/lib/messages/common";
import type { DiskChange, EditorBase, EditorConflict } from "./types";
import type { EditorSession } from "./use-editor-session";

export interface SaveDeps {
  isJson: boolean;
  /** a file was saved: what is on disk now */
  onSaved?: (path: string, saved: { mtime: number; size: number; text: string }) => void;
  hasEdits: () => boolean;
  adopt: (t: EditorBase, doc: Text | null) => void;
  adoptIfEqual: (theirs: EditableText | null) => boolean;
  setConflict: (c: EditorConflict | null) => void;
  checkDisk: (kind: DiskChange) => Promise<void>;
}

function savedToast(target: string, historyId: string | null | undefined) {
  toast.success("Saved", {
    description: target,
    action: historyId
      ? {
          label: "Restore previous version",
          onClick: () => {
            editApi
              .restoreHistory(target, historyId)
              .then(() => toast.success("Previous version restored", { description: target }))
              .catch((e) => toast.error("Could not restore", { description: errorMessage(e) }));
          },
        }
      : undefined,
  });
}

/**
 * Save with the base hash (a 409 becomes a conflict unless the disk already holds our text).
 * A second save while one is in flight waits for it, then saves again if there is still
 * something new. Invalid JSON opens a dialog first unless `skipJsonCheck`.
 */
export function useEditorSave(session: EditorSession, deps: SaveDeps) {
  const { editorRef, baseRef, trackRef, pathRef, maxBytesRef, missingRef, readDisk } = session;
  const { isJson, onSaved, hasEdits, adopt, adoptIfEqual, setConflict, checkDisk } = deps;
  const [saving, setSaving] = useState(false);
  const [jsonDialog, setJsonDialog] = useState<JsonProblem | null>(null);
  /** the save in flight (a second Cmd-S waits for it, then saves again if still dirty) */
  const inflightRef = useRef<Promise<boolean> | null>(null);
  const doSaveRef = useRef<(skipJsonCheck?: boolean) => Promise<boolean>>(async () => false);

  const doSave = useCallback(
    async (skipJsonCheck = false): Promise<boolean> => {
      const ed = editorRef.current;
      if (!ed) return false;
      const track = trackRef.current;
      if (track.saving) {
        // Cmd-S while a save is in flight: save again afterwards if there is still something new.
        const prev = inflightRef.current;
        if (!prev) return false;
        return prev.then((ok) => {
          if (!ok || !editorRef.current) return false;
          if (!hasEdits() && !missingRef.current) return true;
          return doSaveRef.current(skipJsonCheck);
        });
      }
      const doc = ed.getDoc();
      if (!doc) return false;
      const content = ed.textOf(doc);
      if (isJson && !skipJsonCheck) {
        const p = jsonProblem(content);
        if (p) {
          setJsonDialog(p);
          return false;
        }
      }
      if (utf8Length(content) > maxBytesRef.current) {
        toast.error("Too large to save", { description: `The editor saves files up to ${sizeLimitLabel(maxBytesRef.current)}.` });
        return false;
      }
      const target = pathRef.current;
      const creating = missingRef.current;
      track.saving = true;
      track.gen += 1;
      setSaving(true);
      let resolveInflight: (ok: boolean) => void = () => {};
      inflightRef.current = new Promise<boolean>((r) => (resolveInflight = r));
      let ok = false;
      try {
        const r = await editApi.saveFile({
          path: target,
          content,
          base_sha256: creating ? null : baseRef.current.sha256,
          ...(creating ? { create: true } : {}),
        });
        track.ownShas.add(r.sha256);
        adopt({ sha256: r.sha256, text: content }, doc);
        onSaved?.(target, { mtime: r.mtime, size: r.size, text: content });
        savedToast(target, r.history_id);
        ok = true;
        return true;
      } catch (e) {
        if (hasStatus(e, HTTP.CONFLICT)) {
          const theirs = await readDisk(target).catch(() => null);
          if (adoptIfEqual(theirs)) {
            // The file on disk already holds exactly the editor's text.
            ok = true;
            return true;
          }
          if (theirs && theirs.sha256 === baseRef.current.sha256 && !creating) {
            // Nothing changed after all (e.g. a racing touch): just report the error.
            toast.error(COMMON_MESSAGES.couldNotSave, { description: errorMessage(e) });
          } else {
            setConflict({ theirs, reason: "save" });
          }
          return false;
        }
        toast.error(COMMON_MESSAGES.couldNotSave, { description: errorMessage(e) });
        return false;
      } finally {
        track.saving = false;
        track.gen += 1;
        inflightRef.current = null;
        resolveInflight(ok);
        setSaving(false);
        const pending = track.pendingCheck;
        track.pendingCheck = null;
        if (pending) void checkDisk(pending);
      }
    },
    [editorRef, trackRef, baseRef, pathRef, maxBytesRef, missingRef, readDisk, isJson, hasEdits, adopt, adoptIfEqual, setConflict, checkDisk, onSaved],
  );
  useEffect(() => {
    doSaveRef.current = doSave;
  }, [doSave]);

  return { saving, doSave, jsonDialog, setJsonDialog };
}
