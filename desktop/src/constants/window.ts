// Window sizes, timings and input mappings (app/window.ts, storage/window-state.ts, security/, bridge/).

import type { Command } from "../shared/contract";

export const WINDOW_MIN_WIDTH = 480;
export const WINDOW_MIN_HEIGHT = 360;
/** Saved bounds smaller than this are ignored. Kept apart from WINDOW_MIN_*: merging changes restores. */
export const RESTORE_MIN_WIDTH = 400;
export const RESTORE_MIN_HEIGHT = 300;
export const WINDOW_DEFAULT_SIZE = { width: 1280, height: 860 } as const;
export const WINDOW_STATE_SAVE_DEBOUNCE_MS = 500;
/** Saved bounds count as on screen when this much of the window overlaps a display's work area. */
export const OFFSCREEN_MARGIN_PX = 40;
/** How far above a work area's top the window's top edge may be. */
export const OFFSCREEN_TOP_SLACK_PX = 10;
export const WINDOW_BACKGROUND = "#ffffff";
/** Popups from the viewer's own pages ("open raw file"). */
export const POPUP_SIZE = { width: 1000, height: 800 } as const;
/** The hidden offscreen window a PDF export renders in. */
export const PDF_RENDER_WINDOW_SIZE = { width: 900, height: 1200 } as const;
/** Three-finger swipes (macOS) go back / forward. */
export const SWIPE_TO_COMMAND: ReadonlyMap<string, Command> = new Map([["left", "back"], ["right", "forward"]]);
/** Mouse back / forward buttons (Windows, Linux). */
export const APP_COMMAND_TO_COMMAND: ReadonlyMap<string, Command> = new Map([
  ["browser-backward", "back"],
  ["browser-forward", "forward"],
]);
