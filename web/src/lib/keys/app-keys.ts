// App-wide shortcuts (edit, back / forward) and the desktop menu's commands for them: the keyboard
// side, pure (tested in test/keys/app-keys.test.ts). The page acts on them in hooks/shell/use-shortcuts.ts.

import { COMMANDS, type Command as AppCommand } from "../desktop/contract.ts";
import type { KeyLike } from "./keys.ts";

/** The desktop menu's Edit File / Done Editing / Go > Back / Forward (desktop/src/shared/page-events.ts). */
export { COMMAND_EVENT as APP_COMMAND_EVENT } from "../desktop/contract.ts";
export type { AppCommand };

export function isAppCommand(v: unknown): v is AppCommand {
  return typeof v === "string" && (COMMANDS as readonly string[]).includes(v);
}

/**
 * The command of a key press: Cmd/Ctrl+I edits, Cmd/Ctrl+[ / ] go back / forward. On a Mac only
 * Cmd counts (Ctrl+I / Ctrl+[ mean other things in text fields and terminals); never with Shift
 * or Alt.
 */
export function appKeyAction(e: KeyLike, mac: boolean): Exclude<AppCommand, "done"> | null {
  if (e.altKey || e.shiftKey) return null;
  const mod = mac ? e.metaKey && !e.ctrlKey : e.ctrlKey && !e.metaKey;
  if (!mod) return null;
  // a Latin letter as typed; otherwise (another layout) the key in the I position
  const key = /^[a-z]$/i.test(e.key) ? e.key.toLowerCase() : e.code === "KeyI" ? "i" : e.key;
  if (key === "i") return "edit";
  if (key === "[") return "back";
  if (key === "]") return "forward";
  // a layout whose bracket keys type something else
  return e.code === "BracketLeft" ? "back" : e.code === "BracketRight" ? "forward" : null;
}

/**
 * The shortcut shown for a command. Back / forward: Cmd+[ / ] on a Mac (the browser's own keys
 * too); in the desktop app Ctrl+[ / ] elsewhere; in a browser elsewhere its Alt+Left / Right.
 */
export function shortcutLabel(cmd: AppCommand, mac: boolean, desktop: boolean): string {
  if (cmd === "done") return "Esc";
  if (cmd === "edit") return mac ? "⌘I" : "Ctrl+I";
  const bracket = cmd === "back" ? "[" : "]";
  if (mac) return `⌘${bracket}`;
  if (desktop) return `Ctrl+${bracket}`;
  return cmd === "back" ? "Alt+←" : "Alt+→";
}
