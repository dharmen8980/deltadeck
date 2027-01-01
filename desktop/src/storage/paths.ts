// Where the app keeps its logs and the server's data dir, under userData.

import fs from "node:fs";
import path from "node:path";
import { app } from "electron";
import { PRIVATE_DIR_MODE } from "../constants/fs";
import { DATA_DIR, LOGS_DIR, SERVER_LOG } from "../constants/paths";

export const logsDir = () => path.join(app.getPath("userData"), LOGS_DIR);
export const logFile = () => path.join(logsDir(), SERVER_LOG);
export const dataDir = () => path.join(app.getPath("userData"), DATA_DIR);

/** Create the server's data dir (private to the user) if needed; returns its path. */
export function ensureDataDir(): string {
  const dir = dataDir();
  fs.mkdirSync(dir, { recursive: true, mode: PRIVATE_DIR_MODE });
  return dir;
}
