import type { HiddenReason } from "./types/files.ts";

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
