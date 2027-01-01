// Typed client for the local FastAPI backend. Every request is a relative
// same-origin `/api/...` URL; nothing in here ever talks to another host.

import type { ProjectNames } from "@/lib/complete";

export type FileKind =
  | "markdown"
  | "mermaid"
  | "image"
  | "pdf"
  | "json"
  | "csv"
  | "xlsx"
  | "docx"
  | "code"
  | "text"
  | "binary";

export interface AppConfig {
  /** basename of the root; null when no folder is selected */
  root_name: string | null;
  /** full canonical path of the root; null when no folder is selected */
  root_path?: string | null;
  /** true when the server runs without a root: only /api/config and /api/roots* work */
  no_root?: boolean;
  /** the folder can be switched from the UI (false with --lock-root) */
  root_switch_enabled?: boolean;
  /** Per-launch token for mutating /api/roots/* and /api/seen/* (same-site requests only). */
  root_token?: string;
  /** the server keeps the "changed since you last looked" history for this folder (/api/seen*) */
  seen_enabled?: boolean;
  /** the folder is inside a git work tree and git is usable: /api/git/* (read-only) */
  git_enabled?: boolean;
  repo_prefix: string;
  search_max_bytes: number;
  /** served by the desktop app (its server takes no command-line options) */
  desktop?: boolean;
  version: string | number;
  /** Tier 3 editing (on unless --read-only). Absent on older servers: treat as false. */
  edit_enabled?: boolean;
  /** editing allowed but off for this folder (the data dir overlaps it): why */
  edit_off_reason?: string | null;
  /** Per-launch token for /api/edit/*, only present when editing is enabled. */
  edit_token?: string;
  deny_patterns?: string[];
  /** names the built-in deny patterns leave out (.env templates such as .env.example) */
  deny_except_patterns?: string[];
  /** the deny patterns those exceptions apply to (the built-in ones; --deny entries stay strict) */
  deny_lifted_patterns?: string[];
  ignore_patterns?: string[];
  upload_ext?: string[];
  upload_max_bytes?: number;
  /** largest file the editor opens and saves (absent on older servers: EDIT_MAX_BYTES) */
  edit_max_bytes?: number;
  /** protected (deny-list) files can be shown read-only on request (false with --no-reveal) */
  reveal_enabled?: boolean;
  /** this folder's hidden-file settings can be changed (off when the data dir overlaps it) */
  hiding_enabled?: boolean;
}

/** Why a file or folder is hidden: git ignores it, the viewer's ignore list, the user hid it, its name starts with "." (a dotfile), or the deny list. */
export type HiddenReason = "git" | "ignore" | "deny" | "user" | "dot";

export interface FileEntry {
  path: string;
  name: string;
  size: number;
  mtime: number;
  kind: FileKind;
  ext: string;
  /** /api/file only: why the opened file is hidden */
  hidden?: HiddenReason;
  /** /api/tree: git ignores it (or a folder above it); shown dimmed */
  ignored?: boolean;
}

/** A child of a hidden folder (/api/hidden). Folders are listed when opened. */
export interface HiddenEntry {
  path: string;
  name: string;
  dir: boolean;
  reason: HiddenReason;
  /** "user": the user pattern that hides this exact path; "ignore": the ignore pattern its name matched */
  rule?: string;
  /** rule is an --ignore pattern */
  extra?: boolean;
  /** "show" or "hide": the user's choice for this exact path */
  choice?: "show" | "hide";
  kind?: FileKind;
  ext?: string;
  size?: number;
  mtime?: number;
}

export interface TreeResponse {
  files: FileEntry[];
  dirs: string[];
  /** visible folders git ignores, or inside one (shown dimmed) */
  ignored_dirs?: string[];
  version: number;
  /** how many top-level items are hidden (the Hidden files button's badge) */
  hidden_count?: number;
}

export interface HiddenListResponse {
  path: string;
  reason: HiddenReason;
  entries: HiddenEntry[];
  truncated: boolean;
}

/** A folder's hidden-file settings (GET /api/hiding), kept by the server in its data dir. */
export interface HidingState {
  root: string;
  /** false when the data dir overlaps the folder: nothing can be changed (`disabled_reason` says why) */
  enabled: boolean;
  disabled_reason: string | null;
  version: number;
  hide_git: boolean;
  /** names starting with "." are hidden (on by default) */
  hide_dot: boolean;
  git_available: boolean;
  /** the user's patterns, as stored ("*.log", "/docs/old") */
  rules: string[];
  /** exact paths the user chose to show (on the ignore list, dotfiles or git-ignored) */
  show: string[];
  /** exact paths the user chose to hide */
  hide: string[];
  /** --ignore / DELTADECK_IGNORE patterns */
  extra: string[];
  /** always hidden (.git, temp files) */
  always: string[];
  deny: string[];
  limits: { max_rules: number; max_rule_len: number; max_add: number; max_paths: number; max_choices: number };
  /** only on the SSE "hiding" event: the tab that made the change */
  client?: string;
}

/** POST /api/hiding/update body; every field but `root` is optional. */
export interface HidingUpdate {
  hide_git?: boolean;
  hide_dot?: boolean;
  add_rules?: string[];
  remove_rules?: string[];
  /** folder-relative paths to show or hide (at most `limits.max_paths` together) */
  show?: string[];
  hide?: string[];
}

export interface HidingUpdateResult extends HidingState {
  /** pending: the server answered before working out what changed (a big folder); the tree fills in through "change" events */
  applied: { hidden: string[]; shown: string[]; truncated?: boolean; pending?: boolean };
}

export type HiddenGroup = "builtin" | "dot" | "git" | "user" | "deny";

/** One row of the Hidden files dialog (GET /api/hiding/items): a topmost hidden item, a shown one, or a visible dotfile or git-ignored one. */
export interface HiddenRow {
  path: string;
  name: string;
  dir: boolean;
  group: HiddenGroup;
  /** eye open: it shows in the sidebar */
  visible: boolean;
  rule?: string;
  /** rule is an --ignore pattern */
  extra?: boolean;
  choice?: "show" | "hide";
  kind?: FileKind;
  ext?: string;
}

export interface HiddenItems {
  root: string;
  version: number;
  hide_git: boolean;
  hide_dot: boolean;
  git_available: boolean;
  rows: HiddenRow[];
  truncated: boolean;
}

/** Files below a hidden item (GET /api/hiding/count); null: the server ran out of time, ask again. */
export type HiddenCount = { files: number; more: boolean } | null;

export interface FileInfo extends FileEntry {
  mime: string;
  /** with reveal and editing on: a protected .env file the editor can save (no history is kept) */
  editable?: boolean;
}

export interface ContentResponse {
  path: string;
  text: string;
  size: number;
  truncated: boolean;
  /** of the version read (absent on older servers) */
  mtime?: number;
  sha256?: string;
}

export interface TextSegment {
  start: number;
  end: number;
  start_line: number;
  text: string;
}

export interface TextGap {
  start: number;
  end: number;
}

export interface TextResponse {
  path: string;
  size: number;
  segments: TextSegment[];
  gaps: TextGap[];
}

/**
 * One page of a CSV / xlsx preview: the header and data rows from `offset` (header excluded). A
 * page is capped by rows, cells and text (long cells are cut, ending with "…").
 */
export interface TablePageResponse {
  header: string[];
  rows: string[][];
  /** data row (0-based) of rows[0] */
  offset: number;
  /** data rows in all (header excluded) */
  total_rows: number;
  /** this page does not hold every data row */
  truncated: boolean;
  /** rows follow this page */
  has_more: boolean;
  /** rows a page holds (estimated on the last page) */
  page_size: number;
  /** the widest row's length */
  total_cols: number;
  /** rows wider than the shown columns */
  cols_truncated: boolean;
}

export interface CsvResponse extends TablePageResponse {
  /** total_rows is estimated from the bytes per row (a huge file is not read to its end) */
  total_estimated: boolean;
}

export interface XlsxSheet {
  name: string;
  /** data rows (the first row is the header) */
  total_rows: number;
}

/** Every sheet, and one page of sheet `sheet` (the index asked for, clamped to the last). */
export interface XlsxResponse extends TablePageResponse {
  sheets: XlsxSheet[];
  sheet: number;
}

/** /api/docx: a Word document converted on the server (view-only, sanitized). */
export interface DocxResponse {
  path: string;
  /** sanitized HTML, one top-level element per line; only with format=html */
  html?: string;
  /** the same content as markdown: searched, snapshotted and diffed */
  markdown: string;
  /** [startLine, endLine] (1-based) in `markdown` of each top-level HTML element */
  blocks: [number, number][];
  /** what the conversion left out (unsupported content, dropped images) */
  warnings: string[];
  /** the document was cut at a block boundary (size limit) */
  truncated: boolean;
  images: number;
  images_dropped: number;
  size: number;
  mtime: number;
}

export interface NameHit {
  path: string;
  name: string;
  kind: FileKind;
}

export interface ContentMatch {
  line: number;
  offset: number;
  text: string;
  ranges: [number, number][];
}

export interface ContentHit {
  path: string;
  kind: FileKind;
  score: number;
  matches: ContentMatch[];
  match_count: number;
}

export interface SearchResponse {
  indexing: boolean;
  /** content-search coverage (older servers omit these) */
  indexed_files?: number;
  indexable_files?: number;
  limit_reached?: boolean;
  limit_reason?: "files" | "bytes" | "disk" | "error" | null;
  names: NameHit[];
  content: ContentHit[];
}

export interface ChangeEvent {
  version: number;
  added: string[];
  modified: string[];
  deleted: string[];
  renames: { from: string; to: string }[];
  dirs_changed: boolean;
  /** the set of hidden tree items changed */
  hidden_changed?: boolean;
}

/** M modified, A added (staged, not in HEAD), D deleted, R renamed, ?? untracked, U conflict. */
export type GitStatusCode = "M" | "A" | "D" | "R" | "??" | "U";

export interface GitStatusFile {
  path: string;
  status: GitStatusCode;
  /** renames: the path in the last commit (only when it is visible in this folder) */
  origPath: string | null;
  /** lines against the last commit; null when binary or not counted (too large, too many files) */
  added: number | null;
  removed: number | null;
  binary: boolean;
  kind: FileKind | null;
  /** null for deleted files */
  mtime: number | null;
  size: number | null;
}

export interface GitStatusResponse {
  /** abbreviated HEAD commit; null before the first commit */
  head: string | null;
  branch: string | null;
  /** the root inside the work tree, "" or "sub/dir/" */
  prefix: string;
  /** newest change first; deleted files last */
  files: GitStatusFile[];
  /** more changed files than the server lists */
  truncated: boolean;
}

export interface GitHeadBlob {
  oid: string;
  size: number;
  /** null when binary or too large */
  text: string | null;
  binary: boolean;
  tooLarge: boolean;
}

export interface GitFileResponse {
  path: string;
  /** null: no uncommitted change */
  status: GitStatusCode | null;
  origPath: string | null;
  /** the version in the last commit; null when the file is not in it */
  head: GitHeadBlob | null;
  headCommit: string | null;
  exists: boolean;
}

export interface GitBlameCommit {
  short: string;
  author: string;
  /** unix seconds */
  authorTime: number;
  summary: string;
  /** the line is not committed yet */
  uncommitted: boolean;
}

export interface GitBlameLine {
  line: number;
  commit: string;
  text: string;
}

export interface GitBlameResponse {
  path: string;
  start: number;
  /** lines in the file */
  total: number;
  /** false: the file is not in any commit yet */
  tracked: boolean;
  lines: GitBlameLine[];
  commits: Record<string, GitBlameCommit>;
}

export class ApiError extends Error {
  status: number;
  body: unknown;
  constructor(status: number, message: string, body: unknown) {
    super(message);
    this.status = status;
    this.body = body;
  }
}

function qs(params: Record<string, string | number | undefined | null>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null) continue;
    sp.set(k, String(v));
  }
  const s = sp.toString();
  return s ? `?${s}` : "";
}

async function getJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, { signal, cache: "no-store", credentials: "same-origin" });
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    throw new ApiError(0, "Cannot reach the viewer server. Is `uv run deltadeck` running?", null);
  }
  if (!res.ok) {
    let body: unknown = null;
    let message = `${res.status} ${res.statusText}`;
    try {
      body = await res.json();
      const detail = (body as { detail?: unknown })?.detail;
      if (typeof detail === "string") message = `${res.status}: ${detail}`;
    } catch {
      /* not JSON */
    }
    if (res.status === 403) message = `Access refused (403)${message.includes(":") ? message.slice(message.indexOf(":")) : ""}`;
    if (res.status === 404) message = "File not found (404). It may have been deleted or moved.";
    throw new ApiError(res.status, message, body);
  }
  return (await res.json()) as T;
}

export const rawUrl = (path: string) => `/api/raw${qs({ path })}`;

/**
 * The first `maxBytes` of a file as UTF-8 text (invalid bytes replaced, like /api/text), cut at
 * the last line break when there was more. For find in a large file whose text is not all loaded.
 */
export async function rawText(path: string, maxBytes: number, signal?: AbortSignal): Promise<{ text: string; truncated: boolean }> {
  let res: Response;
  try {
    res = await fetch(rawUrl(path), { signal, cache: "no-store", credentials: "same-origin" });
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    throw new ApiError(0, "Cannot reach the viewer server.", null);
  }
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
  `/api/pdf${qs({ path, paper: o.paper, orientation: o.orientation, toc: o.toc ? 1 : 0 })}`;

/** Paths last listed as protected (deny-list): opening one asks for its metadata with reveal
 * straight away, instead of after a refused request. */
const protectedPaths = new Set<string>();
export const noteHidden = (entries: { path: string; dir: boolean; reason: HiddenReason }[] | undefined) => {
  for (const e of entries ?? []) {
    if (!e.dir && e.reason === "deny") protectedPaths.add(e.path);
    else protectedPaths.delete(e.path);
  }
};
export const isKnownProtected = (path: string) => protectedPaths.has(path);
export const noteProtected = (path: string) => void protectedPaths.add(path);

export const api = {
  config: (signal?: AbortSignal) => getJson<AppConfig>("/api/config", signal),
  tree: (signal?: AbortSignal) => getJson<TreeResponse>("/api/tree", signal),
  /** the direct children of one hidden folder */
  hidden: (path: string, signal?: AbortSignal) =>
    getJson<HiddenListResponse>(`/api/hidden${qs({ path })}`, signal).then((r) => {
      noteHidden(r.entries);
      return r;
    }),
  /** reveal: metadata of a protected (deny-list) file, which is refused (403) without it */
  file: (path: string, signal?: AbortSignal, opts?: { reveal?: boolean }) =>
    getJson<FileInfo>(`/api/file${qs({ path, reveal: opts?.reveal ? 1 : undefined })}`, signal),
  content: (path: string, signal?: AbortSignal) =>
    getJson<ContentResponse>(`/api/content${qs({ path })}`, signal),
  textInitial: (path: string, signal?: AbortSignal) =>
    getJson<TextResponse>(`/api/text${qs({ path })}`, signal),
  textRange: (path: string, start: number, length: number, signal?: AbortSignal) =>
    getJson<TextResponse>(`/api/text${qs({ path, start, length })}`, signal),
  textLine: (path: string, line: number, signal?: AbortSignal) =>
    getJson<TextResponse>(`/api/text${qs({ path, line })}`, signal),
  /** a protected file's text, only after the user confirmed (read-only view) */
  revealedText: (path: string, signal?: AbortSignal) =>
    getJson<TextResponse>(`/api/text${qs({ path, reveal: 1 })}`, signal),
  revealedTextRange: (path: string, start: number, length: number, signal?: AbortSignal) =>
    getJson<TextResponse>(`/api/text${qs({ path, start, length, reveal: 1 })}`, signal),
  /** a protected .env file's full text and the sha256 of its bytes, for the editor (never /api/raw) */
  revealedContent: (path: string, signal?: AbortSignal) =>
    getJson<ContentResponse & { sha256: string }>(`/api/content${qs({ path, reveal: 1 })}`, signal),
  csv: (path: string, offset = 0, signal?: AbortSignal) =>
    getJson<CsvResponse>(`/api/csv${qs({ path, offset: offset || undefined })}`, signal),
  xlsx: (path: string, sheet = 0, offset = 0, signal?: AbortSignal) =>
    getJson<XlsxResponse>(`/api/xlsx${qs({ path, sheet: sheet || undefined, offset: offset || undefined })}`, signal),
  docx: (path: string, signal?: AbortSignal) => getJson<DocxResponse>(`/api/docx${qs({ path })}`, signal),
  docxMarkdown: (path: string, signal?: AbortSignal) =>
    getJson<DocxResponse>(`/api/docx${qs({ path, format: "markdown" })}`, signal),
  /** The text "changed since viewed" and git compare: a .docx is tracked as its markdown. */
  trackedText: (path: string, kind: string, signal?: AbortSignal): Promise<string> =>
    kind === "docx"
      ? getJson<DocxResponse>(`/api/docx${qs({ path, format: "markdown" })}`, signal).then((r) => r.markdown)
      : getJson<ContentResponse>(`/api/content${qs({ path })}`, signal).then((r) => r.text),
  gitStatus: (signal?: AbortSignal) => getJson<GitStatusResponse>("/api/git/status", signal),
  gitFile: (path: string, signal?: AbortSignal) => getJson<GitFileResponse>(`/api/git/file${qs({ path })}`, signal),
  gitBlame: (path: string, start: number, count: number, signal?: AbortSignal) =>
    getJson<GitBlameResponse>(`/api/git/blame${qs({ path, start, count })}`, signal),
  search: (
    params: { q: string; folder?: string; types?: string[]; limit?: number },
    signal?: AbortSignal,
  ) =>
    getJson<SearchResponse>(
      `/api/search${qs({
        q: params.q,
        folder: params.folder || undefined,
        types: params.types && params.types.length ? params.types.join(",") : undefined,
        limit: params.limit,
      })}`,
      signal,
    ),
  /** names from the search index starting with `prefix`; `path` (the open file) only ranks them */
  complete: (params: { prefix: string; path?: string; limit?: number }, signal?: AbortSignal) =>
    getJson<ProjectNames>(`/api/complete${qs({ prefix: params.prefix, path: params.path || undefined, limit: params.limit })}`, signal),
};

export function errorMessage(e: unknown): string {
  if (e instanceof ApiError) return e.message;
  if (e instanceof Error) return e.message;
  return String(e);
}
