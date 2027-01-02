"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Text } from "@codemirror/state";
import { toast } from "sonner";
import { hasStatus, HTTP } from "@/lib/api";
import { DISK_RECHECK_MS } from "@/lib/edit/constants";
import type { EditableText } from "@/lib/edit/load-for-edit";
import type { DiskChange, EditorBase, EditorConflict } from "./types";
import type { EditorSession } from "./use-editor-session";

interface Dirty {
  hasEdits: () => boolean;
  updateDirty: () => void;
  markClean: (doc: Text | null) => void;
}

/**
 * Keeps the editor in step with the file on disk: a change reported by the live-updates stream
 * reloads the editor when it has no unsaved edits, is adopted silently when the disk holds the
 * editor's text, and otherwise raises a conflict. Our own saves never count. A deletion marks
 * the file missing (not dirty: saving creates it again).
 */
export function useDiskSync(session: EditorSession, { hasEdits, updateDirty, markClean }: Dirty) {
  const { editorRef, baseRef, trackRef, pathRef, missingRef, setMissing, setLiveText, setBase, readDisk } = session;
  const [conflict, setConflict] = useState<EditorConflict | null>(null);
  const checkDiskRef = useRef<(kind: DiskChange, recheck?: boolean) => Promise<void>>(async () => {});

  /** `t` is the new base: no conflict, not missing, clean */
  const adopt = useCallback(
    (t: EditorBase, doc: Text | null) => {
      setBase(t);
      setMissing(false);
      setConflict(null);
      markClean(doc);
    },
    [setBase, setMissing, markClean],
  );

  const replaceWith = useCallback(
    (t: EditableText) => {
      const ed = editorRef.current;
      if (!ed) return;
      if (ed.getText() !== t.text) ed.setText(t.text);
      setLiveText(t.text);
      adopt(t, ed.getDoc());
    },
    [editorRef, setLiveText, adopt],
  );

  /** The disk now holds exactly the editor's text: adopt it as the new base, no conflict. */
  const adoptIfEqual = useCallback(
    (theirs: EditableText | null): boolean => {
      const ed = editorRef.current;
      if (!ed || !theirs || ed.getText() !== theirs.text) return false;
      adopt(theirs, ed.getDoc());
      return true;
    },
    [editorRef, adopt],
  );

  const setMissingNow = useCallback(
    (m: boolean) => {
      setMissing(m);
      updateDirty();
    },
    [setMissing, updateDirty],
  );

  const checkDisk = useCallback(
    async (kind: DiskChange, recheck = false): Promise<void> => {
      const track = trackRef.current;
      if (track.saving) {
        track.pendingCheck = kind;
        return;
      }
      if (kind === "deleted") {
        setMissingNow(true);
        return;
      }
      const gen = track.gen;
      let theirs: EditableText;
      try {
        theirs = await readDisk();
      } catch (e) {
        if (hasStatus(e, HTTP.NOT_FOUND) && gen === track.gen && !track.saving) setMissingNow(true);
        return;
      }
      if (track.saving) {
        track.pendingCheck = kind;
        return;
      }
      if (gen !== track.gen) {
        // A save started and finished while this read was in flight: the result may be older
        // than our own save. Read again.
        void checkDiskRef.current(kind, recheck);
        return;
      }
      if (theirs.sha256 === baseRef.current.sha256) {
        if (missingRef.current) setMissingNow(false);
        return; // our own save, or a touch without content change
      }
      if (adoptIfEqual(theirs)) return; // someone saved exactly what we have
      if (track.ownShas.has(theirs.sha256) && !recheck) {
        // Looks like a late answer about one of our own earlier saves: look once more.
        setTimeout(() => void checkDiskRef.current(kind, true), DISK_RECHECK_MS);
        return;
      }
      if (!hasEdits()) {
        replaceWith(theirs);
        toast.info("Reloaded: the file changed on disk", { description: pathRef.current });
        return;
      }
      setConflict({ theirs, reason: "disk" });
    },
    [trackRef, baseRef, missingRef, pathRef, readDisk, setMissingNow, replaceWith, adoptIfEqual, hasEdits],
  );
  useEffect(() => {
    checkDiskRef.current = checkDisk;
  }, [checkDisk]);

  return { conflict, setConflict, adopt, replaceWith, adoptIfEqual, checkDisk };
}
