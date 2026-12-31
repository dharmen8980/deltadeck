// Menu -> page messages. The renderer has no preload and no IPC: the main process runs one fixed
// line in the viewer page that dispatches a named window event, with a detail taken from a closed
// list (never text from elsewhere), so this is the whole surface.

export const PICK_EVENT = "deltadeck:pick-folder"; // web/src/components/root-switcher.tsx PICK_FOLDER_EVENT
export const FIND_EVENT = "deltadeck:find"; // web/src/lib/find/registry.ts FIND_EVENT
export const COMMAND_EVENT = "deltadeck:command"; // web/src/lib/app-keys.ts APP_COMMAND_EVENT

export const FIND_ACTIONS = ["open", "next", "prev"] as const;
export type FindAction = (typeof FIND_ACTIONS)[number];

/** Edit > Edit File / Done Editing, Go > Back / Forward (web/src/lib/app-keys.ts APP_COMMANDS). */
export const COMMANDS = ["edit", "done", "back", "forward"] as const;
export type Command = (typeof COMMANDS)[number];

/** The script for "Open Folder…": the page runs its own folder flow. */
export function pickFolderScript(): string {
  return `window.dispatchEvent(new Event(${JSON.stringify(PICK_EVENT)})); 0`;
}

/** The script for Edit > Find / Find Next / Find Previous; throws on anything else. */
export function findScript(action: FindAction): string {
  if (!(FIND_ACTIONS as readonly string[]).includes(action)) throw new Error(`bad find action: ${String(action)}`);
  return `window.dispatchEvent(new CustomEvent(${JSON.stringify(FIND_EVENT)}, { detail: ${JSON.stringify(action)} })); 0`;
}

/** The script for Edit File / Done Editing / Back / Forward; throws on anything else. */
export function commandScript(command: Command): string {
  if (!(COMMANDS as readonly string[]).includes(command)) throw new Error(`bad command: ${String(command)}`);
  return `window.dispatchEvent(new CustomEvent(${JSON.stringify(COMMAND_EVENT)}, { detail: ${JSON.stringify(command)} })); 0`;
}
