// Client for the opt-in editing API (/api/edit/*). Every request is a relative
// same-origin URL, carries the per-launch X-Edit-Token and a JSON body (or
// multipart for uploads), so the server's CSRF checks always pass for us and
// never for another page.

import { api, ApiError, rawUrl, type AppConfig } from "@/lib/api";
import { FETCH_INIT, fetchOrThrow, GATED_FETCH_INIT, responseError } from "@/lib/api/http";
import { API_MESSAGES } from "@/lib/api/messages";
import { qsAlways } from "@/lib/api/query";
import { API_ROUTES, CONTENT_TYPE_JSON, HEADERS } from "@/lib/api/routes";
import { withTokenRetry } from "@/lib/api/token-retry";
import { HTTP } from "@/lib/constants/http-status";
import { MIB } from "@/lib/constants/units";
import { sha256Hex } from "@/lib/digest";
import { EDIT_MAX_BYTES } from "@/lib/edit-limits";
import { formatBytes } from "@/lib/format";

export { foldName, nameRules, utf8Length, validateName, validatePath, type NameRules } from "@/lib/name-rules";

export { EDIT_MAX_BYTES };

/** The editor's size limit: the server's (config.edit_max_bytes), else EDIT_MAX_BYTES. */
export function editMaxBytes(config: AppConfig | null | undefined): number {
  const n = config?.edit_max_bytes;
  return typeof n === "number" && Number.isFinite(n) && n > 0 ? n : EDIT_MAX_BYTES;
}

/** "2 MB" */
export const sizeLimitLabel = (bytes: number) => (Number.isInteger(bytes / MIB) ? `${bytes / MIB} MB` : formatBytes(bytes));

export interface SaveResult {
  path: string;
  sha256: string;
  size: number;
  mtime: number;
  history_id: string | null;
}

export interface CurrentInfo {
  sha256: string;
  size: number;
  mtime: number;
}

export interface HistoryVersion {
  id: string;
  path: string;
  saved_at: number | string;
  size: number;
  sha256: string;
  reason: string;
}

export interface TrashItem {
  id: string;
  original_path: string;
  deleted_at: number | string;
  kind: "file" | "dir";
  size: number;
  file_count: number;
}

export interface AuditEntry {
  ts: number | string;
  op: string;
  path: string;
  to?: string;
  size?: number;
  sha256?: string;
  history_id?: string;
  trash_id?: string;
}

// ---------- token ----------

let token = "";
let refresher: (() => Promise<string | null>) | null = null;

/** Set the edit token (from /api/config) and a way to re-read it after a server restart. */
export function configureEditClient(t: string, refresh: () => Promise<string | null>) {
  token = t;
  refresher = refresh;
}

interface RequestOpts {
  json?: unknown;
  form?: FormData;
  text?: boolean;
  signal?: AbortSignal;
}

async function send(method: string, url: string, opts: RequestOpts): Promise<Response> {
  const headers: Record<string, string> = { [HEADERS.editToken]: token };
  let body: BodyInit | undefined;
  if (opts.form) {
    body = opts.form; // the browser sets multipart/form-data with the boundary
  } else if (opts.json !== undefined) {
    headers[HEADERS.contentType] = CONTENT_TYPE_JSON;
    body = JSON.stringify(opts.json);
  } else if (method !== "GET") {
    headers[HEADERS.contentType] = CONTENT_TYPE_JSON;
    body = "{}";
  }
  return fetch(url, { method, headers, body, signal: opts.signal, ...GATED_FETCH_INIT });
}

async function request<T>(method: string, url: string, opts: RequestOpts = {}): Promise<T> {
  // The server may have restarted with a new token: re-read it once and retry.
  const res = await fetchOrThrow(() =>
    withTokenRetry(() => send(method, url, opts), {
      current: () => token,
      refresh: refresher,
      use: (fresh) => void (token = fresh),
    }),
  );
  if (!res.ok) throw await responseError(res);
  if (opts.text) return (await res.text()) as T;
  const ct = res.headers.get("content-type") ?? "";
  if (!ct.includes("json")) return {} as T;
  return (await res.json()) as T;
}

export const editApi = {
  saveFile: (body: { path: string; content: string; base_sha256: string | null; create?: boolean }) =>
    request<SaveResult>("PUT", API_ROUTES.edit.file, { json: body }),
  mkdir: (path: string) => request<{ path?: string }>("POST", API_ROUTES.edit.mkdir, { json: { path } }),
  move: (from: string, to: string, opts: { overwrite?: boolean; create_parents?: boolean } = {}) =>
    request<{ from: string; to: string }>("POST", API_ROUTES.edit.move, {
      json: { from, to, overwrite: opts.overwrite ?? false, ...(opts.create_parents ? { create_parents: true } : {}) },
    }),
  copy: (from: string, to: string) => request<{ from?: string; to?: string; path?: string }>("POST", API_ROUTES.edit.copy, { json: { from, to } }),
  remove: (path: string) => request<{ trash_id: string }>("POST", API_ROUTES.edit.delete, { json: { path } }),
  trash: (signal?: AbortSignal) => request<{ items: TrashItem[] }>("GET", API_ROUTES.edit.trash, { signal }),
  restoreTrash: (id: string, to?: string) =>
    request<{ path?: string; to?: string }>("POST", API_ROUTES.edit.trashRestore, { json: to ? { id, to } : { id } }),
  purgeTrash: (arg: { id: string } | { all: true }) => request<unknown>("POST", API_ROUTES.edit.trashPurge, { json: arg }),
  history: (path: string, signal?: AbortSignal) =>
    request<{ versions: HistoryVersion[] }>("GET", `${API_ROUTES.edit.history}${qsAlways({ path })}`, { signal }),
  historyContent: (id: string, path: string, signal?: AbortSignal) =>
    request<string>("GET", `${API_ROUTES.edit.historyContent}${qsAlways({ id, path })}`, { text: true, signal }),
  restoreHistory: (path: string, id: string) =>
    request<Partial<SaveResult> & { unchanged?: boolean }>("POST", API_ROUTES.edit.historyRestore, { json: { path, id } }),
  upload: (dir: string, files: File[], overwrite = false) => {
    const form = new FormData();
    form.append("dir", dir);
    if (overwrite) form.append("overwrite", "true");
    for (const f of files) form.append("files", f, f.name);
    return request<{ paths: string[] }>("POST", API_ROUTES.edit.upload, { form });
  },
  audit: (limit = 50, signal?: AbortSignal) =>
    request<{ items?: AuditEntry[]; entries?: AuditEntry[] } | AuditEntry[]>("GET", `${API_ROUTES.edit.audit}${qsAlways({ limit })}`, {
      signal,
    }).then((r) => (Array.isArray(r) ? r : (r.items ?? r.entries ?? []))),
};

// ---------- loading a file for editing ----------

export interface EditableText {
  text: string;
  sha256: string;
  size: number;
  /** every line break in the file is CRLF */
  crlf: boolean;
}

/** Fetch the exact bytes of a file, hash them and decode as UTF-8 (fails on invalid UTF-8).
 * reveal: a protected .env file, which /api/raw never serves: its text comes from /api/content with
 * reveal, checked against the sha256 of the bytes on disk (so invalid UTF-8 is refused there too). */
export async function loadEditable(
  path: string,
  signal?: AbortSignal,
  maxBytes = EDIT_MAX_BYTES,
  reveal = false,
): Promise<EditableText> {
  if (reveal) return loadRevealed(path, signal, maxBytes);
  const res = await fetchOrThrow(() => fetch(rawUrl(path), { ...FETCH_INIT, signal }));
  if (!res.ok) {
    throw new ApiError(res.status, res.status === HTTP.NOT_FOUND ? API_MESSAGES.notFoundShort : `${res.status} ${res.statusText}`, null);
  }
  const buf = await res.arrayBuffer();
  if (buf.byteLength > maxBytes) throw new Error(`This file is larger than ${sizeLimitLabel(maxBytes)} and cannot be edited here.`);
  const sha256 = await sha256Hex(buf);
  let text: string;
  try {
    // ignoreBOM keeps a leading BOM in the string so saving writes it back.
    text = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(buf);
  } catch {
    throw new Error("This file is not valid UTF-8 text, so it cannot be edited here.");
  }
  return { text, sha256, size: buf.byteLength, crlf: allCrlf(text) };
}

function allCrlf(text: string): boolean {
  const lf = (text.match(/\n/g) ?? []).length;
  return lf > 0 && (text.match(/\r\n/g) ?? []).length === lf;
}

async function loadRevealed(path: string, signal: AbortSignal | undefined, maxBytes: number): Promise<EditableText> {
  const r = await api.revealedContent(path, signal);
  if (r.size > maxBytes) throw new Error(`This file is larger than ${sizeLimitLabel(maxBytes)} and cannot be edited here.`);
  const bytes = new TextEncoder().encode(r.text);
  // the server replaces invalid UTF-8: then the text no longer hashes to the file's bytes
  if (bytes.byteLength !== r.size || (await sha256Hex(bytes)) !== r.sha256) {
    throw new Error("This file is not valid UTF-8 text, so it cannot be edited here.");
  }
  return { text: r.text, sha256: r.sha256, size: r.size, crlf: allCrlf(r.text) };
}

export function uploadProblem(file: File, config: AppConfig | null): string | null {
  const exts = config?.upload_ext;
  const max = config?.upload_max_bytes;
  const name = file.name;
  const i = name.lastIndexOf(".");
  const ext = i > 0 ? name.slice(i + 1).toLowerCase() : "";
  if (exts && exts.length && !exts.map((e) => e.toLowerCase().replace(/^\./, "")).includes(ext)) {
    return `${name}: .${ext || "(none)"} files are not allowed (allowed: ${exts.join(", ")})`;
  }
  if (typeof max === "number" && max > 0 && file.size > max) {
    return `${name}: larger than the ${Math.round(max / MIB)} MB upload limit`;
  }
  return null;
}
