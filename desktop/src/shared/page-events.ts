// Menu -> page messages. The renderer has no preload and no IPC: the main process runs one fixed
// line in the viewer page that dispatches a named window event, with a detail taken from a closed
// list (never text from elsewhere), so this is the whole surface. Names: shared/contract.ts.

import { COMMAND_EVENT, COMMANDS, FIND_ACTIONS, FIND_EVENT, PICK_EVENT, type Command, type FindAction } from "./contract";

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
