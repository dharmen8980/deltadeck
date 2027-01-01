// Environment variables the app reads, or sets / scrubs for the server child.

export const ENV_PREFIX = "DELTADECK_";
/** The former prefix, still read by the server as a fallback (server config LEGACY_ENV_PREFIX). */
export const LEGACY_ENV_PREFIX = "DOCS_VIEWER_";
/** Removed from the child's env under both prefixes: the app passes these as flags or owns them. */
export const SCRUBBED_ENV_KEYS = ["ROOT", "PORT", "DATA_DIR", "ALLOW_EDIT", "LOCK_ROOT"] as const;
/** Removed from the child's env: they would change how node / Electron children behave. */
export const SCRUBBED_NODE_ENV = ["ELECTRON_RUN_AS_NODE", "NODE_OPTIONS"] as const;
/** An absolute path here replaces userData (throw-away profiles for e2e/smoke.mjs). */
export const USER_DATA_DIR_ENV = "DELTADECK_USER_DATA_DIR";
/** "1" allows the remote-debugging switches in an unpackaged build (Playwright e2e). */
export const E2E_ENV = "DELTADECK_E2E";
/** Set for the server child (server/deltadeck/desktop.py reads them). */
export const CHILD_ENV = {
  desktop: "DELTADECK_DESKTOP",
  bridgeUrl: "DELTADECK_BRIDGE_URL",
  bridgeToken: "DELTADECK_BRIDGE_TOKEN",
  unbuffered: "PYTHONUNBUFFERED",
} as const;
