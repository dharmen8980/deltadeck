"use client";

import { toast } from "sonner";
import type { EditableText } from "@/lib/edit/load-for-edit";
import { copyWithToast } from "@/lib/util/clipboard";
import type { EditorConflict } from "./types";
import type { EditorSession } from "./use-editor-session";

interface ConflictDeps {
  conflict: EditorConflict | null;
  setConflict: (c: EditorConflict | null) => void;
  replaceWith: (t: EditableText) => void;
  doSave: (skipJsonCheck?: boolean) => Promise<boolean>;
}

/** The conflict banner's choices: Overwrite with mine, Reload theirs, Copy mine. */
export function useConflictActions(session: EditorSession, { conflict, setConflict, replaceWith, doSave }: ConflictDeps) {
  const { editorRef, setBase, setMissing, readDisk } = session;

  const overwrite = async () => {
    if (!conflict) return;
    if (conflict.theirs) setBase(conflict.theirs);
    else setMissing(true);
    setConflict(null);
    await doSave(true);
  };
  const reloadTheirs = async () => {
    const theirs = conflict?.theirs ?? (await readDisk().catch(() => null));
    if (!theirs) {
      toast.error("Could not load the version on disk");
      return;
    }
    replaceWith(theirs);
  };
  const copyMine = async () => {
    const t = editorRef.current?.getText() ?? "";
    await copyWithToast(t, "Your version is on the clipboard");
  };

  return { overwrite, reloadTheirs, copyMine };
}
