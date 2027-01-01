// The bridge's /pdf body (sent by the server's pdf job), validated before anything renders.

import { MARGIN_MM_RANGE, ORIENTATIONS, PAPERS, PRINT_PAGE_PATH, TIMEOUT_MS_RANGE } from "../constants/bridge";
import { HTTP_STATUS } from "../constants/http";
import { BRIDGE_ERRORS } from "../constants/messages";
import { getViewerOrigin, sameOrigin } from "../security/origin";
import { HttpError } from "./http-error";

export interface PdfRequest {
  url: string;
  paper: "a4" | "letter";
  orientation: "portrait" | "landscape" | "auto";
  header_template: string;
  footer_template: string;
  margins_mm: { top: number; bottom: number; left: number; right: number };
  ready_timeout_ms: number;
  nav_timeout_ms: number;
}

const bad = (name: string) => new HttpError(HTTP_STATUS.BAD_REQUEST, `bad ${name}`);

const num = (v: unknown, range: { min: number; max: number }, name: string): number => {
  if (typeof v !== "number" || !Number.isFinite(v) || v < range.min || v > range.max) throw bad(name);
  return v;
};
const str = (v: unknown, name: string): string => {
  if (typeof v !== "string") throw bad(name);
  return v;
};

/** Validate a /pdf body; the URL must be the viewer's own /print page. */
export function parsePdfRequest(b: Record<string, unknown>, origin = getViewerOrigin()): PdfRequest {
  const url = str(b.url, "url");
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    throw bad("url");
  }
  if (u.protocol !== "http:" || !sameOrigin(url, origin) || u.pathname !== PRINT_PAGE_PATH || u.username || u.password)
    throw new HttpError(HTTP_STATUS.BAD_REQUEST, BRIDGE_ERRORS.notPrintPage);
  if (!PAPERS.has(b.paper as string)) throw bad("paper");
  if (!ORIENTATIONS.has(b.orientation as string)) throw bad("orientation");
  const m = (b.margins_mm ?? {}) as Record<string, unknown>;
  if (typeof m !== "object" || m === null) throw bad("margins_mm");
  const margin = (v: unknown) => num(v, MARGIN_MM_RANGE, "margin");
  return {
    url: u.href,
    paper: b.paper as PdfRequest["paper"],
    orientation: b.orientation as PdfRequest["orientation"],
    header_template: str(b.header_template, "header_template"),
    footer_template: str(b.footer_template, "footer_template"),
    margins_mm: { top: margin(m.top), bottom: margin(m.bottom), left: margin(m.left), right: margin(m.right) },
    ready_timeout_ms: num(b.ready_timeout_ms, TIMEOUT_MS_RANGE, "ready_timeout_ms"),
    nav_timeout_ms: num(b.nav_timeout_ms, TIMEOUT_MS_RANGE, "nav_timeout_ms"),
  };
}
