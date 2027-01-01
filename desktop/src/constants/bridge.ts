// The Python <-> Electron bridge (bridge/): routes and request limits. The routes, body limit,
// papers and orientations match server/deltadeck/desktop/ (bridge.py, pdf.py).

export const BRIDGE_ROUTES = { pick: "/pick", pdf: "/pdf" } as const;
/** A /pdf job may only render the viewer's own print page. */
export const PRINT_PAGE_PATH = "/print";
export const BODY_MAX = 1024 * 1024;
export const PAPERS = new Set(["a4", "letter"]);
export const ORIENTATIONS = new Set(["portrait", "landscape", "auto"]);
export const MARGIN_MM_RANGE = { min: 0, max: 100 } as const;
export const TIMEOUT_MS_RANGE = { min: 100, max: 300_000 } as const;
export const PICK_PROMPT_MAX = 200;
export const DEFAULT_PICK_PROMPT = "Choose a folder";
export const BRIDGE_HEADERS_TIMEOUT_MS = 10_000;
export const BRIDGE_KEEP_ALIVE_MS = 5_000;
/** Random bytes in the bearer token (hex-encoded: twice as many characters). */
export const TOKEN_BYTES = 32;
