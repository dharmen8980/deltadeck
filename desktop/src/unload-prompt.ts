// The browser's "Leave this page?" for the main window: the page's beforeunload (unsaved edits)
// otherwise silently blocks reloads, folder switches and quitting in Electron.

import { BrowserWindow, dialog } from "electron";

const LEAVE = 0;

/** Ask Leave / Stay (Stay is the default and Esc) when the page blocks an unload, unless `skip()`:
 * a restart the user already confirmed. */
export function promptBeforeUnload(win: BrowserWindow, skip: () => boolean): void {
  win.webContents.on("will-prevent-unload", (e) => {
    if (skip()) return e.preventDefault();
    const choice = dialog.showMessageBoxSync(win, {
      type: "question", buttons: ["Leave", "Stay"], defaultId: 1, cancelId: 1,
      message: "Leave this page?", detail: "Changes you made may not be saved.",
    });
    if (choice === LEAVE) e.preventDefault();
  });
}
