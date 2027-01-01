// User-facing copy that repeats across features. No imports.

export const COMMON_MESSAGES = {
  copyFailed: "Could not copy to clipboard",
  pathCopied: "Path copied",
  couldNotSave: "Could not save",
  saving: "Saving...",
  loading: "Loading...",
  /** where an empty folder path points (drops, moves, new files) */
  rootFolder: "the root folder",
  /** toast action labels */
  undo: "Undo",
  open: "Open",
} as const;
