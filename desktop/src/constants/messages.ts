// User-facing copy: native dialogs (app/) and the bridge's error details (bridge/, read by the
// server and shown by the web UI). Button indexes are positions in each dialog's `buttons`.

export const SERVER_FAILURE = {
  startFailed: "The viewer server could not start.",
  stopped: "The viewer server stopped unexpectedly.",
  retry: "Retry",
  restart: "Restart",
  showLogs: "Show Logs",
  quit: "Quit",
} as const;
export const FAILURE_BUTTON = { RETRY: 0, LOGS: 1, QUIT: 2 } as const;

export const ALLOW_EDIT_DIALOG = {
  restart: "Restart",
  cancel: "Cancel",
  turnOn: "Allow editing?",
  turnOff: "Turn off editing?",
  turnOnDetail: "Editing lets this app change, move and delete files in the open folder (deleted files go to the Trash). ",
  restartDetail: "The viewer restarts; unsaved changes in the editor are lost.",
} as const;
export const ALLOW_EDIT_BUTTON = { RESTART: 0, CANCEL: 1 } as const;

export const UNLOAD_DIALOG = {
  leave: "Leave",
  stay: "Stay",
  message: "Leave this page?",
  detail: "Changes you made may not be saved.",
} as const;
export const UNLOAD_BUTTON = { LEAVE: 0, STAY: 1 } as const;

export const BRIDGE_ERRORS = {
  badHost: "bad host",
  methodNotAllowed: "method not allowed",
  unauthorized: "unauthorized",
  browserRefused: "browser requests are refused",
  contentType: "content-type must be application/json",
  notFound: "not found",
  badJson: "bad json",
  tooLarge: "request body too large",
  pickBusy: "a folder dialog is already open",
  internal: "internal error",
  notPrintPage: "url must be the viewer's /print page",
} as const;

export const PDF_ERRORS = {
  stuck: "PDF export timed out (the print page stopped responding)",
  navTimeout: "timed out loading the print page",
} as const;
/** The print page answered `status` (or nothing): the web UI has not been built. */
export const printPageUnavailable = (status: number | string) =>
  `print page unavailable (HTTP ${status}); run 'npm run build' in web/`;
