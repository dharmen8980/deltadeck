import { api, hasStatus, HTTP, isKnownProtected, noteProtected, type FileInfo } from "@/lib/api";
import { rememberFileInfo } from "@/lib/files/file-cache";

/** A file's metadata; a protected file is refused (403) and, with reveal on, asked for again with reveal.
 * Kept for the next open (file-cache.ts): a changed mtime or size drops the cached text. */
export function loadFileInfo(path: string, reveal: boolean, signal?: AbortSignal): Promise<FileInfo> {
  if (reveal && isKnownProtected(path)) return api.file(path, signal, { reveal: true }).then(rememberFileInfo);
  return api
    .file(path, signal)
    .catch((e: unknown) => {
      if (!reveal || !hasStatus(e, HTTP.FORBIDDEN)) throw e;
      return api.file(path, signal, { reveal: true }).then((f) => {
        noteProtected(path);
        return f;
      });
    })
    .then(rememberFileInfo);
}
