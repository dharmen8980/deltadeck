// Where the app keeps its profile (settings, window state, logs, the server's data dir).

import fs from "node:fs";
import path from "node:path";

const APP_DIR = "DeltaDeck";
const LEGACY_APP_DIR = "Local Docs Viewer"; // the app's former name

/** An absolute `override` (DELTADECK_USER_DATA_DIR: throw-away profiles for e2e/smoke.mjs) as is;
 * else appData/DeltaDeck. Once, the folder of the app's former name (appData/Local Docs Viewer) is
 * moved there so settings, remembered folders and the data dir carry over; if that move fails,
 * the old folder stays in use. */
export function userDataDir(appData: string, override?: string): string {
  if (override && path.isAbsolute(override)) return override;
  const dir = path.join(appData, APP_DIR);
  const legacy = path.join(appData, LEGACY_APP_DIR);
  if (fs.existsSync(dir) || !fs.existsSync(legacy)) return dir;
  try {
    fs.renameSync(legacy, dir);
    return dir;
  } catch {
    return legacy;
  }
}
