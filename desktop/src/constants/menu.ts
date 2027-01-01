// Menu accelerators (app/menu.ts). The page handles the same keys itself (web/src/lib/keys/app-keys.ts,
// web/src/lib/find/keys.ts); Done Editing has none: Esc in the page.

export const ACCELERATORS = {
  openFolder: "CmdOrCtrl+O",
  find: "CmdOrCtrl+F",
  findNext: "CmdOrCtrl+G",
  findPrevious: "Shift+CmdOrCtrl+G",
  editFile: "CmdOrCtrl+I",
  back: "CmdOrCtrl+[",
  forward: "CmdOrCtrl+]",
} as const;
