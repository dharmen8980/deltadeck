// Native dialogs: sheets on the main window when there is one, else free-standing.

import { app, dialog, MessageBoxOptions, MessageBoxReturnValue, OpenDialogOptions, OpenDialogReturnValue } from "electron";
import {
  ALLOW_EDIT_BUTTON, ALLOW_EDIT_DIALOG, FAILURE_BUTTON, SERVER_FAILURE,
} from "../constants/messages";
import { showLogs } from "./shell-actions";
import { getMainWindow, showWindow } from "./window";

export function showMessageBox(opts: MessageBoxOptions): Promise<MessageBoxReturnValue> {
  const win = getMainWindow();
  return win ? dialog.showMessageBox(win, opts) : dialog.showMessageBox(opts);
}

export function showOpenDialog(opts: OpenDialogOptions): Promise<OpenDialogReturnValue> {
  const win = getMainWindow();
  return win ? dialog.showOpenDialog(win, opts) : dialog.showOpenDialog(opts);
}

/** Bridge /pick: a folder sheet on the main window, brought to the front. */
export async function pickFolder(prompt: string): Promise<string | null> {
  showWindow();
  if (process.platform === "darwin") app.focus({ steal: true });
  const r = await showOpenDialog({ title: prompt, message: prompt, properties: ["openDirectory", "createDirectory"] });
  return r.canceled ? null : r.filePaths[0] ?? null;
}

/** Retry (labelled `retry`) / Show Logs / Quit; Show Logs keeps the dialog up, Quit quits. */
export async function failureDialog(message: string, detail: string, retry: string): Promise<"retry" | "quit"> {
  for (;;) {
    const { response } = await showMessageBox({
      type: "error", buttons: [retry, SERVER_FAILURE.showLogs, SERVER_FAILURE.quit],
      defaultId: FAILURE_BUTTON.RETRY, cancelId: FAILURE_BUTTON.QUIT, message, detail,
    });
    if (response === FAILURE_BUTTON.LOGS) {
      showLogs();
      continue;
    }
    if (response === FAILURE_BUTTON.QUIT) app.quit();
    return response === FAILURE_BUTTON.RETRY ? "retry" : "quit";
  }
}

/** Settings > Allow editing: true when the user accepts the restart it needs. */
export async function confirmAllowEdit(on: boolean): Promise<boolean> {
  const d = ALLOW_EDIT_DIALOG;
  const { response } = await showMessageBox({
    type: "question", buttons: [d.restart, d.cancel],
    defaultId: ALLOW_EDIT_BUTTON.RESTART, cancelId: ALLOW_EDIT_BUTTON.CANCEL,
    message: on ? d.turnOn : d.turnOff,
    detail: (on ? d.turnOnDetail : "") + d.restartDetail,
  });
  return response === ALLOW_EDIT_BUTTON.RESTART;
}
