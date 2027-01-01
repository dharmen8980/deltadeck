// Shapes of /api/tree, /api/file, the live-update stream (types only).

export type FileKind =
  | "markdown"
  | "mermaid"
  | "image"
  | "pdf"
  | "json"
  | "csv"
  | "xlsx"
  | "docx"
  | "code"
  | "text"
  | "binary";


/** Why a file or folder is hidden: git ignores it, the viewer's ignore list, the user hid it, its name starts with "." (a dotfile), or the deny list. */
export type HiddenReason = "git" | "ignore" | "deny" | "user" | "dot";

export interface FileEntry {
  path: string;
  name: string;
  size: number;
  mtime: number;
  kind: FileKind;
  ext: string;
  /** /api/file only: why the opened file is hidden */
  hidden?: HiddenReason;
  /** /api/tree: git ignores it (or a folder above it); shown dimmed */
  ignored?: boolean;
}

export interface TreeResponse {
  files: FileEntry[];
  dirs: string[];
  /** visible folders git ignores, or inside one (shown dimmed) */
  ignored_dirs?: string[];
  version: number;
  /** how many top-level items are hidden (the Hidden files button's badge) */
  hidden_count?: number;
}

export interface FileInfo extends FileEntry {
  mime: string;
  /** with reveal and editing on: a protected .env file the editor can save (no history is kept) */
  editable?: boolean;
}

export interface ChangeEvent {
  version: number;
  added: string[];
  modified: string[];
  deleted: string[];
  renames: { from: string; to: string }[];
  dirs_changed: boolean;
  /** the set of hidden tree items changed */
  hidden_changed?: boolean;
}
