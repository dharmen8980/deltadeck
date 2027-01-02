import type { EditableText } from "@/lib/edit/load-for-edit";

/** what the live-updates stream reported about the open file */
export type DiskChange = "modified" | "deleted" | "added";

/** the version on disk the editor's next save replaces */
export interface EditorBase {
  sha256: string | null;
  text: string;
}

export interface EditorConflict {
  theirs: EditableText | null;
  reason: "save" | "disk";
}

/** save bookkeeping the disk check reads */
export interface SaveTracker {
  saving: boolean;
  /** bumped whenever a save starts or ends: disk reads that overlap a save are stale */
  gen: number;
  /** sha256 of every version this editor session wrote */
  ownShas: Set<string>;
  /** a disk check that arrived during a save, run when it ends */
  pendingCheck: DiskChange | null;
}
