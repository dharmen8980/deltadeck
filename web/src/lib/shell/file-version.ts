// Which version of the open file is on screen (pure, no "@/" imports: unit tested with node --test).
import type { FileInfo } from "../api/types/files.ts";
import type { GitStatusCode } from "../api/types/git.ts";
import { CONTENT_MAX, TEXT_KINDS } from "../changes/change-rules.ts";

export interface ShownVersion {
  info: Pick<FileInfo, "path" | "mtime" | "size">;
  reloadKey: number;
}

/** A cached version of the same file was replaced by a newer one without a reload (a reload
 * refetches by itself): the viewer must reload. */
export function replacedCachedVersion(prev: ShownVersion | null, next: ShownVersion): boolean {
  return (
    !!prev &&
    prev.info.path === next.info.path &&
    prev.reloadKey === next.reloadKey &&
    (prev.info.mtime !== next.info.mtime || prev.info.size !== next.info.size)
  );
}

/** Blame is offered for text files small enough to diff that git already tracks. */
export function canBlame(file: Pick<FileInfo, "kind" | "size"> | null | undefined, status: GitStatusCode | null | undefined): boolean {
  return Boolean(file && TEXT_KINDS.has(file.kind) && file.size <= CONTENT_MAX && status !== "??");
}
