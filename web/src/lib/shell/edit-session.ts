// The open edit session (pure, no "@/" imports: unit tested with node --test).
import type { FileInfo } from "../api/types/files.ts";

/** The open edit session. `from` is the previous path while following a rename. */
export interface EditSession {
  path: string;
  from?: string;
  session: number;
  file: FileInfo;
}

/** The route `path` shows this session's file (its path, or the path it was renamed from). */
export function showsSession(edit: EditSession, path: string): boolean {
  return path === edit.path || path === edit.from;
}

/** Unsaved edits in `path` or in a file under it. */
export function hasUnsavedUnder(edit: EditSession | null, dirty: boolean, path: string): boolean {
  return !!edit && dirty && (edit.path === path || edit.path.startsWith(`${path}/`));
}

/** The session following its file to `to`; `from` defaults to the session's path. */
export function movedSession(edit: EditSession, to: string, from: string = edit.path): EditSession {
  return { ...edit, path: to, from };
}

/** Browser tab title: the open file and folder, with a dot while there are unsaved edits. */
export function documentTitle(path: string, rootName: string | null | undefined, unsaved: boolean): string {
  const where = [path.split("/").pop(), rootName].filter(Boolean).join(" · ");
  const name = where ? `${where} — DeltaDeck` : "DeltaDeck";
  return unsaved ? `● ${name}` : name;
}
