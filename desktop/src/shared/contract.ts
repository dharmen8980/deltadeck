// The desktop <-> web page contract: the window events the desktop menu dispatches in the viewer
// page and the closed lists of details they carry. This file exists twice, byte for byte:
// desktop/src/shared/contract.ts and web/src/lib/desktop/contract.ts (no imports, so both builds
// compile it as is). desktop/test/contract.test.js and web/test/desktop-contract.test.ts fail when
// the copies differ. Change both together; the values are cross-process names, never rename them.

/** File > Open Folder...: the page runs its own folder flow (web/src/hooks/roots/use-root-actions.ts). */
export const PICK_EVENT = "deltadeck:pick-folder";
/** Edit > Find / Find Next / Find Previous, detail: a FindAction (web/src/lib/find/registry.ts). */
export const FIND_EVENT = "deltadeck:find";
/** Edit > Edit File / Done Editing, Go > Back / Forward, detail: a Command (web/src/lib/keys/app-keys.ts). */
export const COMMAND_EVENT = "deltadeck:command";

export const FIND_ACTIONS = ["open", "next", "prev"] as const;
export type FindAction = (typeof FIND_ACTIONS)[number];

export const COMMANDS = ["edit", "done", "back", "forward"] as const;
export type Command = (typeof COMMANDS)[number];
