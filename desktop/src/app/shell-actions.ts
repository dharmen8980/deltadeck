// Help > Show Logs / Open Data Folder: reveal the app's own folders in the file manager.

import fs from "node:fs";
import { shell } from "electron";
import { ensureDataDir, logFile, logsDir } from "../storage/paths";

export function showLogs(): void {
  if (fs.existsSync(logFile())) shell.showItemInFolder(logFile());
  else void shell.openPath(logsDir());
}

export function openDataFolder(): void {
  void shell.openPath(ensureDataDir());
}
