// Client for the opt-in editing API (/api/edit/*). Every request is a relative
// same-origin URL, carries the per-launch X-Edit-Token and a JSON body (or
// multipart for uploads), so the server's CSRF checks always pass for us and
// never for another page.

import type { AppConfig } from "@/lib/api";
import { fetchOrThrow, GATED_FETCH_INIT, responseError } from "@/lib/api/http";
import { qsAlways } from "@/lib/api/query";
import { API_ROUTES, CONTENT_TYPE_JSON, HEADERS } from "@/lib/api/routes";
import { withTokenRetry } from "@/lib/api/token-retry";
import { MIB } from "@/lib/constants/units";
import { AUDIT_DEFAULT_LIMIT, EDIT_MAX_BYTES } from "@/lib/edit/constants";
import { formatBytes } from "@/lib/files/format";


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
  audit: (limit = AUDIT_DEFAULT_LIMIT, signal?: AbortSignal) =>
    request<{ items?: AuditEntry[]; entries?: AuditEntry[] } | AuditEntry[]>("GET", `${API_ROUTES.edit.audit}${qsAlways({ limit })}`, {
      signal,
    }).then((r) => (Array.isArray(r) ? r : (r.items ?? r.entries ?? []))),
};
