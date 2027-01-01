// Typed client for the local FastAPI backend's read endpoints. Every request is a relative
// same-origin `/api/...` URL; nothing in here ever talks to another host.

import { HTTP } from "../constants/http-status.ts";
import { ApiError, FETCH_INIT, fetchOrThrow, readJsonBody } from "./http.ts";
import { API_MESSAGES } from "./messages.ts";
import { noteHidden } from "./protected-paths.ts";
import { qs } from "./query.ts";
import { API_ROUTES } from "./routes.ts";
import type { AppConfig } from "./types/config.ts";
import type { FileInfo, TreeResponse } from "./types/files.ts";
import type { GitBlameResponse, GitFileResponse, GitStatusResponse } from "./types/git.ts";
import type { HiddenListResponse } from "./types/hiding.ts";
import type { ProjectNames, SearchResponse } from "./types/search.ts";
import type { ContentResponse, CsvResponse, DocxResponse, TextResponse, XlsxResponse } from "./types/viewers.ts";

async function getJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const res = await fetchOrThrow(() => fetch(url, { signal, ...FETCH_INIT }), API_MESSAGES.unreachableHint);
  if (!res.ok) {
    const body = await readJsonBody(res);
    let message = `${res.status} ${res.statusText}`;
    const detail = (body as { detail?: unknown } | null)?.detail;
    if (typeof detail === "string") message = `${res.status}: ${detail}`;
    if (res.status === HTTP.FORBIDDEN) message = `Access refused (403)${message.includes(":") ? message.slice(message.indexOf(":")) : ""}`;
    if (res.status === HTTP.NOT_FOUND) message = API_MESSAGES.notFound;
    throw new ApiError(res.status, message, body);
  }
  return (await res.json()) as T;
}

export const api = {
  config: (signal?: AbortSignal) => getJson<AppConfig>(API_ROUTES.config, signal),
  tree: (signal?: AbortSignal) => getJson<TreeResponse>(API_ROUTES.tree, signal),
  /** the direct children of one hidden folder */
  hidden: (path: string, signal?: AbortSignal) =>
    getJson<HiddenListResponse>(`${API_ROUTES.hidden}${qs({ path })}`, signal).then((r) => {
      noteHidden(r.entries);
      return r;
    }),
  /** reveal: metadata of a protected (deny-list) file, which is refused (403) without it */
  file: (path: string, signal?: AbortSignal, opts?: { reveal?: boolean }) =>
    getJson<FileInfo>(`${API_ROUTES.file}${qs({ path, reveal: opts?.reveal ? 1 : undefined })}`, signal),
  content: (path: string, signal?: AbortSignal) =>
    getJson<ContentResponse>(`${API_ROUTES.content}${qs({ path })}`, signal),
  textInitial: (path: string, signal?: AbortSignal) =>
    getJson<TextResponse>(`${API_ROUTES.text}${qs({ path })}`, signal),
  textRange: (path: string, start: number, length: number, signal?: AbortSignal) =>
    getJson<TextResponse>(`${API_ROUTES.text}${qs({ path, start, length })}`, signal),
  textLine: (path: string, line: number, signal?: AbortSignal) =>
    getJson<TextResponse>(`${API_ROUTES.text}${qs({ path, line })}`, signal),
  /** a protected file's text, only after the user confirmed (read-only view) */
  revealedText: (path: string, signal?: AbortSignal) =>
    getJson<TextResponse>(`${API_ROUTES.text}${qs({ path, reveal: 1 })}`, signal),
  revealedTextRange: (path: string, start: number, length: number, signal?: AbortSignal) =>
    getJson<TextResponse>(`${API_ROUTES.text}${qs({ path, start, length, reveal: 1 })}`, signal),
  /** a protected .env file's full text and the sha256 of its bytes, for the editor (never /api/raw) */
  revealedContent: (path: string, signal?: AbortSignal) =>
    getJson<ContentResponse & { sha256: string }>(`${API_ROUTES.content}${qs({ path, reveal: 1 })}`, signal),
  csv: (path: string, offset = 0, signal?: AbortSignal) =>
    getJson<CsvResponse>(`${API_ROUTES.csv}${qs({ path, offset: offset || undefined })}`, signal),
  xlsx: (path: string, sheet = 0, offset = 0, signal?: AbortSignal) =>
    getJson<XlsxResponse>(`${API_ROUTES.xlsx}${qs({ path, sheet: sheet || undefined, offset: offset || undefined })}`, signal),
  docx: (path: string, signal?: AbortSignal) => getJson<DocxResponse>(`${API_ROUTES.docx}${qs({ path })}`, signal),
  docxMarkdown: (path: string, signal?: AbortSignal) =>
    getJson<DocxResponse>(`${API_ROUTES.docx}${qs({ path, format: "markdown" })}`, signal),
  /** The text "changed since viewed" and git compare: a .docx is tracked as its markdown. */
  trackedText: (path: string, kind: string, signal?: AbortSignal): Promise<string> =>
    kind === "docx"
      ? getJson<DocxResponse>(`${API_ROUTES.docx}${qs({ path, format: "markdown" })}`, signal).then((r) => r.markdown)
      : getJson<ContentResponse>(`${API_ROUTES.content}${qs({ path })}`, signal).then((r) => r.text),
  gitStatus: (signal?: AbortSignal) => getJson<GitStatusResponse>(API_ROUTES.git.status, signal),
  gitFile: (path: string, signal?: AbortSignal) => getJson<GitFileResponse>(`${API_ROUTES.git.file}${qs({ path })}`, signal),
  gitBlame: (path: string, start: number, count: number, signal?: AbortSignal) =>
    getJson<GitBlameResponse>(`${API_ROUTES.git.blame}${qs({ path, start, count })}`, signal),
  search: (
    params: { q: string; folder?: string; types?: string[]; limit?: number },
    signal?: AbortSignal,
  ) =>
    getJson<SearchResponse>(
      `${API_ROUTES.search}${qs({
        q: params.q,
        folder: params.folder || undefined,
        types: params.types && params.types.length ? params.types.join(",") : undefined,
        limit: params.limit,
      })}`,
      signal,
    ),
  /** names from the search index starting with `prefix`; `path` (the open file) only ranks them */
  complete: (params: { prefix: string; path?: string; limit?: number }, signal?: AbortSignal) =>
    getJson<ProjectNames>(`${API_ROUTES.complete}${qs({ prefix: params.prefix, path: params.path || undefined, limit: params.limit })}`, signal),
};
