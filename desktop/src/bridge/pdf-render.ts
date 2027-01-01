// PDF export in Electron's own Chromium: the bridge's /pdf job renders the viewer's static /print
// page in a hidden, offscreen, sandboxed window on a non-persistent session whose every request
// that is not same-origin with the viewer is blocked (the equivalent of the server's pdf/guards.py),
// then webContents.printToPDF. One render at a time; the window is destroyed after each job.
// Error statuses and messages match pdf/renderer.py (504/503/502/500). Every await on the page is raced
// against a deadline, so a hung print page (renderer spinning) fails the job with 504, the renderer
// is killed and the queue moves on, instead of wedging every later export.

import { BrowserWindow, session, Session } from "electron";
import { HTTP_STATUS } from "../constants/http";
import { PDF_ERRORS, printPageUnavailable } from "../constants/messages";
import {
  CLEAR_STORAGE_TIMEOUT_MS, ERROR_DETAIL_MAX, MM_PER_INCH, PDF_PARTITION, PRINT_PAGE_GLOBALS, PRINT_SLACK_MS, READY_POLL_MS,
} from "../constants/pdf";
import { MS_PER_SECOND } from "../constants/time";
import { PDF_RENDER_WINDOW_SIZE } from "../constants/window";
import { hardenSession, markInternal, SECURE_PREFS } from "../security/hardening";
import { getViewerOrigin } from "../security/origin";
import type { PdfRequest } from "./pdf-request";
import { within } from "./within";

export type PdfResult =
  | { pdf_base64: string; errors: Record<string, unknown>; title: string }
  | { error: { status: number; detail: string } };

export class RenderError extends Error {
  constructor(readonly status: number, readonly detail: string) {
    super(detail);
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let ses: Session | null = null;

function pdfSession(): Session {
  if (!ses) {
    ses = session.fromPartition(PDF_PARTITION, { cache: false });
    hardenSession(ses, { pdf: true });
  }
  return ses;
}

let queue: Promise<unknown> = Promise.resolve();

/** Serialised: one hidden window at a time. */
export function renderPdf(job: PdfRequest): Promise<PdfResult> {
  const run = queue.then(() => renderOne(job));
  queue = run.catch(() => undefined);
  return run;
}

async function renderOne(job: PdfRequest): Promise<PdfResult> {
  const s = pdfSession();
  const win = new BrowserWindow({
    show: false,
    ...PDF_RENDER_WINDOW_SIZE,
    paintWhenInitiallyHidden: true,
    webPreferences: { ...SECURE_PREFS, session: s, offscreen: true, backgroundThrottling: false, devTools: false,
      plugins: false, javascript: true, images: true },
  });
  const wc = win.webContents;
  markInternal(wc);
  wc.setAudioMuted(true);
  wc.on("will-prevent-unload", (e) => e.preventDefault());
  let hung = false;
  const stuck = (detail: string) => () => {
    hung = true;
    return new RenderError(HTTP_STATUS.GATEWAY_TIMEOUT, detail);
  };
  const end = Date.now() + job.nav_timeout_ms + job.ready_timeout_ms + PRINT_SLACK_MS;
  try {
    let status = 0;
    wc.on("did-navigate", (_e, url, code) => {
      if (url.startsWith(getViewerOrigin())) status = code;
    });
    try {
      await within(wc.loadURL(job.url), job.nav_timeout_ms, stuck(PDF_ERRORS.navTimeout));
    } catch (e) {
      if (e instanceof RenderError) throw e;
      // ERR_ABORTED etc. with a non-200 response still reaches did-navigate
      if (!status) throw new RenderError(HTTP_STATUS.UNAVAILABLE, printPageUnavailable("?"));
    }
    if (status !== HTTP_STATUS.OK) throw new RenderError(HTTP_STATUS.UNAVAILABLE, printPageUnavailable(status || "?"));

    // executeJavaScript runs as the embedder, so the page's CSP (no 'unsafe-eval') does not apply.
    // Each call is raced against `until` (a hung renderer never answers).
    const ev = <T>(expr: string, until = end, detail: string = PDF_ERRORS.stuck) =>
      within(wc.executeJavaScript(expr, false) as Promise<T>, until - Date.now(), stuck(detail));
    const deadline = Date.now() + job.ready_timeout_ms;
    const notReady = `document did not finish rendering within ${Math.floor(job.ready_timeout_ms / MS_PER_SECOND)}s ` +
      "(diagrams, images or fonts still loading)";
    while (!(await ev<boolean>(PRINT_PAGE_GLOBALS.ready, deadline, notReady))) {
      if (Date.now() >= deadline) throw new RenderError(HTTP_STATUS.GATEWAY_TIMEOUT, notReady);
      await sleep(READY_POLL_MS);
    }
    const errors = (await ev<Record<string, unknown> | null>(PRINT_PAGE_GLOBALS.errors)) || {};
    if (errors.fatal) throw new RenderError(HTTP_STATUS.BAD_GATEWAY, `print page could not render the document: ${String(errors.fatal)}`);
    const title = String((await ev<unknown>(PRINT_PAGE_GLOBALS.title)) || "");
    // The header's <span class="title"> is filled from document.title: use the page's chosen title.
    if (title) await ev<unknown>(`document.title = ${JSON.stringify(title)}; 0`);
    // orientation=auto: the page picks one from the diagram's aspect ratio
    const chosen = String((await ev<unknown>(PRINT_PAGE_GLOBALS.orientation)) || "");
    const landscape = (chosen || job.orientation) === "landscape";
    errors.orientation = landscape ? "landscape" : "portrait";
    const inch = (mm: number) => mm / MM_PER_INCH;
    const m = job.margins_mm;
    const data = await within(wc.printToPDF({
      pageSize: job.paper === "a4" ? "A4" : "Letter",
      landscape,
      printBackground: true,
      preferCSSPageSize: true,
      margins: { top: inch(m.top), bottom: inch(m.bottom), left: inch(m.left), right: inch(m.right) },
      displayHeaderFooter: true,
      headerTemplate: job.header_template,
      footerTemplate: job.footer_template,
      generateDocumentOutline: true,
      generateTaggedPDF: true,
    }), end - Date.now(), stuck(PDF_ERRORS.stuck));
    return { pdf_base64: data.toString("base64"), errors, title };
  } catch (e) {
    if (e instanceof RenderError) return { error: { status: e.status, detail: e.detail } };
    const err = e as Error;
    console.error("pdf: export failed", err);
    const msg = (err?.message || "").split("\n")[0].slice(0, ERROR_DETAIL_MAX);
    return { error: { status: HTTP_STATUS.SERVER_ERROR, detail: `PDF export failed: ${err?.name || "Error"}: ${msg}` } };
  } finally {
    // A renderer stuck in a loop may ignore a plain close: kill it first.
    if (hung && !wc.isDestroyed()) wc.forcefullyCrashRenderer();
    if (!win.isDestroyed()) win.destroy();
    await within(s.clearStorageData(), CLEAR_STORAGE_TIMEOUT_MS, () => new Error("clearStorageData timed out")).catch(() => undefined);
  }
}
