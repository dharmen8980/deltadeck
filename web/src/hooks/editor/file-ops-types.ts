import type { ReactNode } from "react";

export type NameMode = "newFile" | "newFolder" | "rename" | "duplicate";

/** the name dialog (new file / folder, rename, duplicate) */
export interface NameState {
  mode: NameMode;
  /** folder the new name lives in */
  dir: string;
  /** existing item (rename / duplicate) */
  path?: string;
  isDir?: boolean;
  value: string;
}

/** the move dialog: the item and the picked destination folder */
export interface MoveState {
  path: string;
  isDir: boolean;
  target: string | null;
}

/** a confirmation before a move, replace or delete */
export interface ConfirmState {
  title: string;
  description: ReactNode;
  label: string;
  destructive?: boolean;
  run: () => void;
}
