// DeltaDeck desktop shell: starts the bridge, spawns the Python viewer server (--desktop) on
// a loopback port, and shows it in one hardened window. See bridge/http.ts for the Python <->
// Electron contract, security/ for the renderer lockdown and app/ for the window, menu and dialogs.

import fs from "node:fs";
import { app, nativeImage, session } from "electron";
import { confirmAllowEdit, failureDialog, pickFolder } from "./app/dialogs";
import { buildMenu } from "./app/menu";
import { openDataFolder, showLogs } from "./app/shell-actions";
import { devIconPath, loadViewer, runCommand, runInPage, setViewerUrl, showWindow } from "./app/window";
import { Bridge, startBridge } from "./bridge/http";
import { APP_NAME, COPYRIGHT, HOMEPAGE } from "./constants/app";
import { USER_DATA_DIR_ENV } from "./constants/env";
import { SERVER_FAILURE } from "./constants/messages";
import { LOOPBACK_HOST } from "./constants/net";
import { hardenAppEarly, hardenSession, hardenWebContents } from "./security/hardening";
import { setViewerOrigin } from "./security/origin";
import { freePort } from "./server/free-port";
import { ServerProcess } from "./server/server-process";
import { findScript, pickFolderScript } from "./shared/page-events";
import { logFile } from "./storage/paths";
import { loadSettings, saveSettings, Settings } from "./storage/settings";
import { userDataDir } from "./storage/user-data";

app.setName(APP_NAME);
app.setPath("userData", userDataDir(app.getPath("appData"), process.env[USER_DATA_DIR_ENV]));
hardenAppEarly();
hardenWebContents();

let settings: Settings;
let bridge: Bridge | null = null;
let quitDone = false;
const server = new ServerProcess();

async function startServer(): Promise<void> {
  const port = await freePort(settings.port);
  setViewerOrigin(`http://${LOOPBACK_HOST}:${port}`);
  setViewerUrl(await server.start({
    port, allowEdit: settings.allowEdit, bridgeUrl: bridge!.url, bridgeToken: bridge!.token,
    onExit: (code, signal) => void serverDied(`exit code ${code ?? signal}`),
  }));
  if (settings.port !== port) saveSettings((settings = { ...settings, port }));
}

/** (Re)start the server and point the window at it; on failure offer Retry / Show Logs / Quit. */
async function launch(): Promise<void> {
  for (;;) {
    try {
      await server.stop();
      await startServer();
      await loadViewer();
      return;
    } catch (e) {
      const detail = `${(e as Error).message}\n\nLog: ${logFile()}`;
      const choice = await failureDialog(SERVER_FAILURE.startFailed, detail, SERVER_FAILURE.retry);
      if (choice !== "retry") return;
    }
  }
}

async function serverDied(why: string): Promise<void> {
  const choice = await failureDialog(SERVER_FAILURE.stopped, `${why}\n\nLog: ${logFile()}`, SERVER_FAILURE.restart);
  if (choice === "retry") await launch();
}

async function setAllowEdit(on: boolean): Promise<void> {
  const restart = await confirmAllowEdit(on);
  if (restart) {
    settings = { ...settings, allowEdit: on };
    saveSettings(settings);
  }
  menu();
  if (restart) await launch();
}

function menu(): void {
  buildMenu({
    allowEdit: settings.allowEdit,
    setAllowEdit: (on) => void setAllowEdit(on),
    showLogs,
    openDataFolder,
    // The page runs its own "Choose folder..." flow (token, unsaved-changes prompt, reload);
    // the server then asks the bridge for the dialog.
    openFolder: () => {
      showWindow();
      runInPage(pickFolderScript());
    },
    // Find in the open file: the page's find bar (or the editor's search panel) handles it.
    find: (action) => runInPage(findScript(action)),
    // Edit File / Done Editing / Back / Forward: the page acts (unsaved-changes prompt included).
    command: runCommand,
  });
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", () => showWindow());
  app.on("window-all-closed", () => {
    if (process.platform !== "darwin") app.quit();
  });
  app.on("activate", () => showWindow());
  // After all windows closed (their beforeunload prompts included): stop the server, then exit.
  app.on("will-quit", (e) => {
    if (quitDone) return;
    e.preventDefault();
    quitDone = true;
    void server.stop().finally(() => {
      bridge?.close();
      app.exit(0);
    });
  });

  void app.whenReady().then(async () => {
    settings = loadSettings();
    hardenSession(session.defaultSession, { pdf: false });
    app.setAboutPanelOptions({ applicationName: APP_NAME, applicationVersion: app.getVersion(),
      copyright: COPYRIGHT, website: HOMEPAGE });
    const icon = devIconPath();
    if (icon && process.platform === "darwin" && fs.existsSync(icon)) app.dock?.setIcon(nativeImage.createFromPath(icon));
    menu();
    bridge = await startBridge(pickFolder);
    await launch();
  });
}
