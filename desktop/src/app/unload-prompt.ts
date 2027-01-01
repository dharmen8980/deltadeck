// The browser's "Leave this page?" for the main window: the page's beforeunload (unsaved edits)
// otherwise silently blocks reloads, folder switches and quitting in Electron.

import { BrowserWindow, dialog } from "electron";
import { UNLOAD_BUTTON, UNLOAD_DIALOG } from "../constants/messages";

/** Ask Leave / Stay (Stay is the default and Esc) when the page blocks an unload, unless `skip()`:
 * a restart the user already confirmed. */
export function promptBeforeUnload(win: BrowserWindow, skip: () => boolean): void {
  win.webContents.on("will-prevent-unload", (e) => {
    if (skip()) return e.preventDefault();
    const choice = dialog.showMessageBoxSync(win, {
      type: "question", buttons: [UNLOAD_DIALOG.leave, UNLOAD_DIALOG.stay],
      defaultId: UNLOAD_BUTTON.STAY, cancelId: UNLOAD_BUTTON.STAY,
      message: UNLOAD_DIALOG.message, detail: UNLOAD_DIALOG.detail,
    });
    if (choice === UNLOAD_BUTTON.LEAVE) e.preventDefault();
  });
}
