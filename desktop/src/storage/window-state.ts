// Main window bounds persisted in userData/window-state.json; restored only if still on a screen.

import { BrowserWindow, Rectangle, screen } from "electron";
import { WINDOW_STATE_FILE } from "../constants/paths";
import {
  OFFSCREEN_MARGIN_PX, OFFSCREEN_TOP_SLACK_PX, RESTORE_MIN_HEIGHT, RESTORE_MIN_WIDTH, WINDOW_DEFAULT_SIZE,
  WINDOW_STATE_SAVE_DEBOUNCE_MS,
} from "../constants/window";
import { readJson, userFile, writeJson } from "./json-file";

interface WindowState extends Rectangle {
  maximized: boolean;
}

const FILE = () => userFile(WINDOW_STATE_FILE);

function visible(r: Rectangle): boolean {
  const m = OFFSCREEN_MARGIN_PX;
  return screen.getAllDisplays().some(({ workArea: a }) =>
    r.x < a.x + a.width - m && r.x + r.width > a.x + m && r.y >= a.y - OFFSCREEN_TOP_SLACK_PX && r.y < a.y + a.height - m);
}

export function loadWindowState(): Partial<WindowState> & { width: number; height: number } {
  const s = readJson(FILE()) as Partial<WindowState> | null;
  const nums = s && [s.x, s.y, s.width, s.height].every((n) => Number.isFinite(n));
  if (!nums || s!.width! < RESTORE_MIN_WIDTH || s!.height! < RESTORE_MIN_HEIGHT) return { ...WINDOW_DEFAULT_SIZE };
  const r = { x: s!.x!, y: s!.y!, width: s!.width!, height: s!.height! };
  return visible(r) ? { ...r, maximized: s!.maximized === true } : { width: r.width, height: r.height };
}

/** Save bounds on move/resize (debounced) and on close. */
export function trackWindowState(win: BrowserWindow): void {
  let timer: NodeJS.Timeout | undefined;
  const save = () => {
    clearTimeout(timer);
    if (win.isDestroyed() || win.isMinimized() || win.isFullScreen()) return;
    writeJson(FILE(), { ...win.getNormalBounds(), maximized: win.isMaximized() });
  };
  const later = () => {
    clearTimeout(timer);
    timer = setTimeout(save, WINDOW_STATE_SAVE_DEBOUNCE_MS);
  };
  win.on("resize", later);
  win.on("move", later);
  win.on("close", save);
}
