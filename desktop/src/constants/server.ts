// The Python viewer server child process (server/).

export const READY_TIMEOUT_MS = 30_000;
/** After closing stdin, wait this long before SIGTERM; then TERM_GRACE_MS before SIGKILL. */
export const STOP_GRACE_MS = 5_000;
export const TERM_GRACE_MS = 2_000;
export const SERVER_LOG_MAX_BYTES = 5 * 1024 * 1024;
/** Unparsed stdout beyond this is cut to its last STDOUT_BUFFER_KEEP chars while waiting for READY. */
export const STDOUT_BUFFER_MAX = 64 * 1024;
export const STDOUT_BUFFER_KEEP = 1024;
/** The server's ready line on stdout (server/deltadeck/desktop/server.py READY_PREFIX). */
export const READY_RE = /^DELTADECK_READY (http:\/\/127\.0\.0\.1:(\d+)\/)\s*$/;
/** GUI launches get a minimal PATH: the usual uv install locations (under home, then absolute). */
export const UV_HOME_PATH_DIRS = [[".local", "bin"], [".cargo", "bin"]] as const;
export const UV_SYSTEM_PATH_DIRS = ["/opt/homebrew/bin", "/usr/local/bin"] as const;
/** Dev: `uv run --project <repo> deltadeck`. */
export const DEV_SERVER_COMMAND = { cmd: "uv", args: ["run", "--project"], entry: "deltadeck" } as const;
