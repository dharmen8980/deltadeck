// What to run for the viewer server. Dev: `uv run --project <repo> deltadeck`; packaged: the
// PyInstaller onedir binary in resources/server.

import path from "node:path";
import { app } from "electron";
import { SERVER_BINARY, SERVER_RESOURCE_DIR, WEB_OUT_DIR } from "../constants/paths";
import { DEV_SERVER_COMMAND, UV_HOME_PATH_DIRS, UV_SYSTEM_PATH_DIRS } from "../constants/server";

const REPO_DIR = path.resolve(__dirname, "..", "..", ".."); // desktop/dist/server -> repo (dev only)

export interface ServerCommand {
  cmd: string;
  args: string[];
  cwd: string;
  env: NodeJS.ProcessEnv;
}

export function serverCommand(): ServerCommand {
  if (app.isPackaged) {
    const exe = path.join(process.resourcesPath, ...SERVER_RESOURCE_DIR, SERVER_BINARY);
    return { cmd: exe, args: [], cwd: path.dirname(exe), env: {} };
  }
  // GUI launches get a minimal PATH: add the usual uv install locations.
  const home = app.getPath("home");
  const extra = [...UV_HOME_PATH_DIRS.map((d) => path.join(home, ...d)), ...UV_SYSTEM_PATH_DIRS];
  const PATH = [...(process.env.PATH ?? "").split(path.delimiter).filter(Boolean), ...extra].join(path.delimiter);
  const { cmd, args, entry } = DEV_SERVER_COMMAND;
  return { cmd, args: [...args, REPO_DIR, entry], cwd: REPO_DIR, env: { PATH } };
}

/** The built web UI the server serves (--ui-dir). */
export const uiDir = () =>
  app.isPackaged ? path.join(process.resourcesPath, ...WEB_OUT_DIR) : path.join(REPO_DIR, ...WEB_OUT_DIR);
