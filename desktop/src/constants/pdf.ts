// PDF export in Electron's Chromium (bridge/pdf-render.ts).

/** No "persist:" prefix: the render session lives in memory only. */
export const PDF_PARTITION = "deltadeck-pdf";
/** printToPDF + the post-ready reads, beyond nav + ready. Python gives up at nav + ready + 60s, so
 * the whole job always ends here first (and the hidden window is gone before Python answers 504). */
export const PRINT_SLACK_MS = 30_000;
export const READY_POLL_MS = 100;
export const MM_PER_INCH = 25.4;
export const ERROR_DETAIL_MAX = 300;
export const CLEAR_STORAGE_TIMEOUT_MS = 5_000;
/** The globals the web print page (web/src/components/print/print-document.tsx) sets; the server's pdf/renderer.py reads the same. */
export const PRINT_PAGE_GLOBALS = {
  ready: "window.__PDF_READY__ === true",
  errors: "window.__PDF_ERRORS__ || {}",
  title: "window.__PDF_TITLE__ || ''",
  orientation: "window.__PDF_ORIENTATION__ || ''",
} as const;
