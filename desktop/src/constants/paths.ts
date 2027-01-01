// File and folder names under userData and the app's resources. SERVER_* must match
// electron-builder.yml (extraResources "to") and scripts/build-server.sh (PyInstaller --name).

export const SETTINGS_FILE = "settings.json";
export const WINDOW_STATE_FILE = "window-state.json";
export const LOGS_DIR = "logs";
export const SERVER_LOG = "server.log";
/** The server's --data-dir under userData. */
export const DATA_DIR = "data";
/** server.log is renamed to server.log + this once it grows past SERVER_LOG_MAX_BYTES. */
export const LOG_ROTATE_SUFFIX = ".1";
/** resources/server/deltadeck-server/ holds the PyInstaller onedir build. */
export const SERVER_RESOURCE_DIR = ["server", "deltadeck-server"] as const;
export const SERVER_BINARY = "deltadeck-server";
/** The built web UI: resources/web/out when packaged, <repo>/web/out in dev. */
export const WEB_OUT_DIR = ["web", "out"] as const;
/** Dev-only window / dock icon, relative to desktop/. */
export const DEV_ICON = ["build", "icon.png"] as const;
