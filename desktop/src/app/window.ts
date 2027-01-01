// The one main window: created on the viewer URL, shown / re-created on demand, and the only
// target of menu -> page scripts (shared/page-events.ts).

import fs from "node:fs";
import path from "node:path";
import { app, BrowserWindow } from "electron";
import { APP_NAME } from "../constants/app";
import { DEV_ICON } from "../constants/paths";
import {
  APP_COMMAND_TO_COMMAND, SWIPE_TO_COMMAND, WINDOW_BACKGROUND, WINDOW_MIN_HEIGHT, WINDOW_MIN_WIDTH,
} from "../constants/window";
import { SECURE_PREFS } from "../security/hardening";
import type { Command } from "../shared/contract";
import { commandScript } from "../shared/page-events";
import { loadWindowState, trackWindowState } from "../storage/window-state";
import { promptBeforeUnload } from "./unload-prompt";

let mainWindow: BrowserWindow | null = null;
let viewerUrl: string | null = null;
let skipUnloadPrompt = false;

export const getMainWindow = () => mainWindow;
export const setViewerUrl = (url: string) => void (viewerUrl = url);

/** desktop/build/icon.png, in dev only (a packaged app has its own icon). */
export const devIconPath = () => app.isPackaged ? null : path.join(__dirname, "..", "..", ...DEV_ICON);

/** Run one fixed script in the viewer page (menu -> page); errors are dropped. */
export function runInPage(script: string): void {
  void mainWindow?.webContents.executeJavaScript(script).catch(() => undefined);
}

export const runCommand = (command: Command) => runInPage(commandScript(command));

export function createWindow(): BrowserWindow {
  const state = loadWindowState();
  const icon = devIconPath();
  const win = new BrowserWindow({
    ...state,
    minWidth: WINDOW_MIN_WIDTH,
    minHeight: WINDOW_MIN_HEIGHT,
    show: false,
    title: APP_NAME,
    backgroundColor: WINDOW_BACKGROUND,
    ...(icon && process.platform === "linux" && fs.existsSync(icon) ? { icon } : {}),
    webPreferences: { ...SECURE_PREFS, plugins: true /* inline PDFs */, devTools: !app.isPackaged },
  });
  if (state.maximized) win.maximize();
  trackWindowState(win);
  // Mouse back / forward buttons (Windows, Linux) and three-finger swipes (macOS) go back / forward.
  win.on("app-command", (_e, cmd) => {
    const command = APP_COMMAND_TO_COMMAND.get(cmd);
    if (command) runCommand(command);
  });
  win.on("swipe", (_e, direction) => {
    const command = SWIPE_TO_COMMAND.get(direction);
    if (command) runCommand(command);
  });
  win.once("ready-to-show", () => win.show());
  win.on("closed", () => {
    if (mainWindow === win) mainWindow = null;
  });
  promptBeforeUnload(win, () => skipUnloadPrompt);
  if (viewerUrl) void win.loadURL(viewerUrl);
  mainWindow = win;
  return win;
}

export function showWindow(): void {
  const win = mainWindow ?? (viewerUrl ? createWindow() : null);
  if (!win) return;
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
}

/** Point the window at the (re)started viewer, or create it. A restart the user already confirmed
 * skips the page's unsaved-changes prompt. */
export async function loadViewer(): Promise<void> {
  if (!mainWindow) {
    createWindow();
    return;
  }
  skipUnloadPrompt = true;
  await mainWindow.loadURL(viewerUrl!).catch(() => undefined);
  skipUnloadPrompt = false;
}
