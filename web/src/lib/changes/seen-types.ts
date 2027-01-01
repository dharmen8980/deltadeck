// Shapes of the "Changed since you last looked" history (/api/seen*) and of the change store (types only).

export interface SeenRecord {
  root: string;
  path: string;
  mtime: number;
  size: number;
  /** when it was viewed (server clock), ms since the epoch */
  viewedAt: number;
}

export interface Snapshot {
  path: string;
  mtime: number;
  size: number;
  viewedAt: number;
  text: string;
}

export interface ViewedVersion {
  path: string;
  mtime: number;
  size: number;
  /** string: snapshot it; null: no text available (drop a stale snapshot); undefined: leave the snapshot alone */
  text?: string | null;
  /**
   * SHA-256 hex of `text` (UTF-8), computed ahead of time (sha256HexOrNull): a keepalive commit too
   * big for the cap sends this instead of the text, and the server keeps the file's text only
   * if it still hashes to it.
   */
  textSha256?: string;
}

/** A `seen` event on the live-update stream: another tab or browser recorded these paths. */
export interface SeenEvent {
  paths: string[];
  /** the writer's `clientId` (a tab skips its own events) */
  client?: string | null;
  /** the whole history of the folder was cleared (`paths` is empty) */
  cleared?: boolean;
  /** with `cleared`: when the history starts again */
  since?: number;
  /** the records of `paths` were dropped (an undone Mark as seen of new files) */
  forgotten?: boolean;
}

export interface ChangeStore {
  readonly root: string;
  /** sent with every write and echoed in the SSE `seen` event */
  readonly clientId: string;
  /**
   * When the folder's history started (server clock, ms since the epoch), as of the last
   * loadSeen() or clear(); null if the server does not say. Files never viewed and modified
   * after it count as new.
   */
  readonly since: number | null;
  loadSeen(): Promise<Map<string, SeenRecord>>;
  /** fresh copies of some records (after a `seen` event) */
  getSeen(paths: string[]): Promise<SeenRecord[]>;
  /**
   * The saved copy, null when there is none. A failed request also gives null, unless
   * `throwOnError` (callers that cache the answer must tell "no copy" from "request failed").
   */
  getSnapshot(path: string, opts?: { throwOnError?: boolean }): Promise<Snapshot | null>;
  /** `keepalive`: the page is going away (small bodies only, see KEEPALIVE_MAX) */
  commit(v: ViewedVersion, opts?: { keepalive?: boolean }): Promise<SeenRecord>;
  /** seen records only; snapshots are kept */
  markSeen(entries: { path: string; mtime: number; size: number }[]): Promise<SeenRecord[]>;
  /** drop the records of `paths` (snapshots are kept): they count as never viewed again */
  forget(paths: string[]): Promise<void>;
  /** exact path and everything below `${from}/` */
  rename(from: string, to: string): Promise<void>;
  /** forget every record and snapshot of the folder; false if the server did not do it */
  clear(): Promise<boolean>;
}

export interface StoreOptions {
  /** the current root token (from /api/config) */
  token: () => string;
  /** re-read the token after a 403 (the server may have restarted); null if unavailable */
  refreshToken?: () => Promise<string | null>;
  fetch?: typeof fetch;
}
