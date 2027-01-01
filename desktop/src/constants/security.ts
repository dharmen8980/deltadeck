// Renderer and session lockdown (security/).

import { LOOPBACK_HOST } from "./net";

/** Refused at startup (except in dev-tree e2e). */
export const FORBIDDEN_SWITCHES = ["remote-debugging-port", "remote-debugging-pipe", "remote-debugging-address"] as const;
/** Same belt and braces as the server's headless Chrome: only loopback resolves. */
export const HOST_RESOLVER_RULES = `MAP * ~NOTFOUND , EXCLUDE ${LOOPBACK_HOST}`;
/** Links elsewhere with these schemes open in the system browser; anything else is dropped. */
export const EXTERNAL_SCHEMES = new Set(["http:", "https:", "mailto:"]);
/** Non-network schemes the main window needs: Chromium's PDF viewer (chrome-extension:, chrome:),
 * devtools in dev, and the page's own data:/blob: URLs. */
export const MAIN_SCHEMES = new Set(["data:", "blob:", "chrome-extension:", "chrome:", "devtools:"]);
export const PDF_SCHEMES = new Set(["data:", "blob:"]);
/** The only permission granted: "Copy" buttons on the viewer's own pages. */
export const ALLOWED_PERMISSION = "clipboard-sanitized-write";
/** Blocked-request warnings show at most this much of the URL. */
export const LOG_URL_MAX = 200;
