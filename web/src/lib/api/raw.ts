// File bytes straight from /api/raw and /api/pdf: URLs for <img>, downloads and the PDF export,
// and the first bytes of a large file as text (find in a file whose text is not all loaded).

import { PDF_PARAM } from "../constants/url-params.ts";
import { ApiError, FETCH_INIT, fetchOrThrow } from "./http.ts";
import { qs } from "./query.ts";
import { API_ROUTES } from "./routes.ts";

export const rawUrl = (path: string) => `${API_ROUTES.raw}${qs({ path })}`;

/**
 * The first `maxBytes` of a file as UTF-8 text (invalid bytes replaced, like /api/text), cut at
 * the last line break when there was more. For find in a large file whose text is not all loaded.
 */
export async function rawText(path: string, maxBytes: number, signal?: AbortSignal): Promise<{ text: string; truncated: boolean }> {
  const res = await fetchOrThrow(() => fetch(rawUrl(path), { signal, ...FETCH_INIT }));
  if (!res.ok || !res.body) throw new ApiError(res.status, `Could not read the file (${res.status})`, null);
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  const parts: string[] = [];
  let got = 0;
  let truncated = false;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    const take = Math.min(value.length, maxBytes - got);
    parts.push(dec.decode(value.subarray(0, take), { stream: true }));
    got += take;
    if (take < value.length || got >= maxBytes) {
      truncated = take < value.length || !(await reader.read()).done;
      void reader.cancel().catch(() => undefined);
      break;
    }
  }
  let text = parts.join("") + dec.decode();
  if (truncated) {
    const nl = text.lastIndexOf("\n");
    text = nl >= 0 ? text.slice(0, nl + 1) : "";
  }
  return { text, truncated };
}

export interface PdfOptions {
  paper: "a4" | "letter";
  orientation: "auto" | "portrait" | "landscape";
  toc: boolean;
}

export const pdfUrl = (path: string, o: PdfOptions) =>
  `${API_ROUTES.pdf}${qs({ path, [PDF_PARAM.paper]: o.paper, [PDF_PARAM.orientation]: o.orientation, [PDF_PARAM.toc]: o.toc ? 1 : 0 })}`;
