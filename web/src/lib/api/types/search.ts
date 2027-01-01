// Shapes of /api/search, /api/complete (types only).

import type { FileKind } from "./files.ts";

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

/** One row of /api/complete. */
export interface ProjectName {
  name: string;
  def: boolean;
  files: number;
}

/** /api/complete: `capped` says the server stopped reading the prefix's rows (a longer one may find more). */
export interface ProjectNames {
  names: ProjectName[];
  capped: boolean;
}
