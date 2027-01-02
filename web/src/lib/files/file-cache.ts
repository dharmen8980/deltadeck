// Recently opened files, kept in memory so opening one again (or going Back) shows it at once:
// the text (/api/content), a .docx conversion, the first table pages, and the metadata
// (/api/file). Every value is stamped with the mtime and size it was read at and is only used
// for that exact version; the metadata is always asked for again, and a changed file is read
// again (hooks/shell/use-open-file.ts). Live-reload events forget a path. Requests for the same thing share
// one fetch, so the viewer and the change tracker never both load a file. Highlighted lines are
// cached by their text in highlight/render.ts, so a cached text finds its colours there.
//
// Protected (deny-list) files are never kept: their text is only read with reveal, which goes
// around this cache, and plain requests for them are refused by the server.

import {
  api,
  isKnownProtected,
  type ContentResponse,
  type CsvResponse,
  type DocxResponse,
  type FileInfo,
  type FileKind,
  type XlsxResponse,
} from "@/lib/api";
import {
  FILE_CACHE_ENTRY_MAX_BYTES,
  FILE_CACHE_MAX_BYTES,
  FILE_CACHE_MAX_ENTRIES,
  FILE_INFO_MAX,
  PREFETCH_CONCURRENCY,
  PREFETCH_MAX_BYTES,
  TABLE_CELL_OVERHEAD_BYTES,
} from "@/lib/files/cache/constants";
import { FileStore } from "@/lib/files/cache/file-store";
import { PrefetchQueue } from "@/lib/files/cache/prefetch-queue";
import { SharedRequests } from "@/lib/files/cache/shared-requests";
import type { Stamp } from "@/lib/files/cache/stamp";

/** A file and the version of it wanted. */
export type FileRef = Stamp & { path: string };

const store = new FileStore(FILE_CACHE_MAX_ENTRIES, FILE_CACHE_MAX_BYTES, FILE_CACHE_ENTRY_MAX_BYTES);
const shared = new SharedRequests();
const infos = new Map<string, FileInfo>();

const flightKey = (what: string, f: FileRef) => `${what}\n${f.path}\n${f.mtime}:${f.size}`;
const stampOf = (f: FileRef): Stamp => ({ mtime: f.mtime, size: f.size });

/** Loads `what` of `f` through the cache: a cached copy of that version, a running request, or a new one. */
function load<T>(
  what: string,
  f: FileRef,
  fetcher: (signal: AbortSignal) => Promise<T>,
  keep: (v: T) => { stamp: Stamp; bytes: number } | null,
  signal?: AbortSignal,
): Promise<T> {
  const hit = store.get<T>(f.path, what, f);
  if (hit !== undefined) return Promise.resolve(hit);
  return shared.run(
    flightKey(what, f),
    (s, current) =>
      fetcher(s).then((v) => {
        // not kept when its path was forgotten meanwhile: it may be from before the change
        const k = current() ? keep(v) : null;
        if (k) store.put(f.path, what, k.stamp, v, k.bytes);
        return v;
      }),
    signal,
  );
}

// /api/content answers with the mtime and size it read, so a text is stamped with its own version.
const keepContent = (r: ContentResponse) => ({ stamp: { mtime: r.mtime ?? NaN, size: r.size }, bytes: r.text.length });

export const peekContent = (f: FileRef) => store.get<ContentResponse>(f.path, "content", f);
export const loadContent = (f: FileRef, signal?: AbortSignal) =>
  load("content", f, (s) => api.content(f.path, s), keepContent, signal);

const keepDocx = (r: DocxResponse) => ({
  stamp: { mtime: r.mtime, size: r.size },
  bytes: (r.html?.length ?? 0) + r.markdown.length,
});

export const peekDocx = (f: FileRef) => store.get<DocxResponse>(f.path, "docx", f);
export const loadDocx = (f: FileRef, signal?: AbortSignal) => load("docx", f, (s) => api.docx(f.path, s), keepDocx, signal);

const tableBytes = (r: { header: string[]; rows: string[][] }) => {
  let n = 0;
  for (const c of r.header) n += c.length + TABLE_CELL_OVERHEAD_BYTES;
  for (const row of r.rows) for (const c of row) n += c.length + TABLE_CELL_OVERHEAD_BYTES;
  return n;
};

// Table pages carry no mtime: stamped with the metadata known before the request (a file
// changed meanwhile only makes the copy newer than its stamp, never older).
export const peekCsv = (f: FileRef, offset: number) => store.get<CsvResponse>(f.path, `csv:${offset}`, f);
export const loadCsv = (f: FileRef, offset: number, signal?: AbortSignal) =>
  load(`csv:${offset}`, f, (s) => api.csv(f.path, offset, s), (r) => ({ stamp: stampOf(f), bytes: tableBytes(r) }), signal);

export const peekXlsx = (f: FileRef, sheet: number, offset: number) =>
  store.get<XlsxResponse>(f.path, `xlsx:${sheet}:${offset}`, f);
export const loadXlsx = (f: FileRef, sheet: number, offset: number, signal?: AbortSignal) =>
  load(
    `xlsx:${sheet}:${offset}`,
    f,
    (s) => api.xlsx(f.path, sheet, offset, s),
    (r) => ({ stamp: stampOf(f), bytes: tableBytes(r) }),
    signal,
  );

/**
 * The text "changed since viewed" and git compare work on (a .docx: its markdown). A .docx the
 * viewer has converted, or is converting, is not converted again.
 */
export function trackedText(f: FileRef, kind: string, signal?: AbortSignal): Promise<string> {
  if (kind !== "docx") return loadContent(f, signal).then((r) => r.text);
  const docx = peekDocx(f);
  if (docx) return Promise.resolve(docx.markdown);
  if (shared.has(flightKey("docx", f))) return loadDocx(f, signal).then((r) => r.markdown);
  return load("docxmd", f, (s) => api.docxMarkdown(f.path, s), keepDocx, signal).then((r) => r.markdown);
}

// ---------- metadata ----------

/** The metadata last read for `path` (to render at once; the caller asks for it again). */
export const peekFileInfo = (path: string): FileInfo | undefined => infos.get(path);

const sameInfo = (a: FileInfo, b: FileInfo) => {
  const ka = Object.keys(a) as (keyof FileInfo)[];
  return ka.length === Object.keys(b).length && ka.every((k) => a[k] === b[k]);
};

/** Keeps fresh metadata; returns the kept object when nothing changed (no re-render downstream). */
export function rememberFileInfo(info: FileInfo): FileInfo {
  const prev = infos.get(info.path);
  if (prev && sameInfo(prev, info)) return prev;
  // a text already read from this version (a reload that ran first) stays
  if (prev && (prev.mtime !== info.mtime || prev.size !== info.size)) store.keepOnly(info.path, info);
  infos.delete(info.path);
  infos.set(info.path, info);
  if (infos.size > FILE_INFO_MAX) infos.delete(infos.keys().next().value as string);
  return info;
}

// ---------- invalidation ----------

/** Forgets a path (and what is below it): a live-reload event changed, moved or deleted it. */
export function forgetFile(path: string): void {
  store.forget(path);
  const below = `${path}/`;
  const hit = (p: string) => p === path || p.startsWith(below);
  for (const p of [...infos.keys()]) if (hit(p)) infos.delete(p);
  // a running request may have read the old text: a reload asks again rather than joining it
  shared.detach((key) => hit(key.slice(key.indexOf("\n") + 1, key.lastIndexOf("\n"))));
}

/** Forgets the metadata of every file (what is hidden changed: its flags may be out of date). */
export const forgetFileInfo = () => infos.clear();

/** Forgets everything (reconnected: changes may have been missed). */
export function forgetAllFiles(): void {
  store.clear();
  infos.clear();
  shared.detach(() => true);
}

// ---------- prefetch ----------

const queue = new PrefetchQueue(PREFETCH_CONCURRENCY);
// Viewers that read /api/content. Not csv/xlsx (paged tables): a CSV's text is read only by the
// change tracker (trackedText), once per new version, after the metadata (NFR-PERF-OPEN-09).
const CONTENT_KINDS = new Set<FileKind>(["markdown", "mermaid", "code", "json"]);

export interface PrefetchTarget extends FileRef {
  kind: FileKind;
}

function starter(t: PrefetchTarget, heavy: boolean): ((signal: AbortSignal) => Promise<unknown>) | null {
  if (isKnownProtected(t.path)) return null;
  if (CONTENT_KINDS.has(t.kind) && t.size <= PREFETCH_MAX_BYTES) {
    return peekContent(t) ? null : (s) => loadContent(t, s);
  }
  if (!heavy) return null;
  // About to be opened (pressed, or opened by the route): worth a table page. Not a .docx: its
  // conversion keeps the server busy (Python, ~200 ms), so the metadata request sent next would
  // wait for it and the page would show later than when the viewer asks for it itself.
  if (t.kind === "csv") return peekCsv(t, 0) ? null : (s) => loadCsv(t, 0, s);
  if (t.kind === "xlsx") return peekXlsx(t, 0, 0) ? null : (s) => loadXlsx(t, 0, 0, s);
  return null;
}

/**
 * Loads a file the user is likely to open next into the cache (hover, press, keyboard focus);
 * `heavy` (a press) also reads a table's first page. Only files listed in
 * the tree or search, never protected ones; failures are ignored (the viewer asks again).
 */
export function prefetchFile(t: PrefetchTarget, heavy = false): void {
  const run = starter(t, heavy);
  if (run) queue.add(t.path, (s) => run(s).catch(() => undefined));
}

export const cancelPrefetch = (path: string) => queue.cancel(path);

/**
 * Starts reading the file the route just opened, alongside its metadata request: the viewer
 * then joins this request. Aborted with `signal` unless the viewer joined it.
 */
export function startOpening(t: PrefetchTarget, signal: AbortSignal): void {
  const run = starter(t, true);
  if (run) run(signal).catch(() => undefined);
}
