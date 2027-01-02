// The sidebar's saved sort, file type filter and "changed only" toggle (no "@/" imports: unit tested).
import type { FileKind } from "../api/types/files.ts";
import { STORAGE_KEYS } from "../constants/storage-keys.ts";
import type { SortMode } from "../files/tree.ts";
import { createPref } from "./prefs.ts";

export const NO_KINDS: FileKind[] = [];

/** A saved kinds list: the strings of a JSON array; anything else (or corrupt JSON) is none. */
export function parseKinds(raw: string | null): FileKind[] {
  try {
    const k: unknown = JSON.parse(raw ?? "[]");
    if (Array.isArray(k)) return k.filter((x): x is FileKind => typeof x === "string");
  } catch {
    // ignore a corrupt saved value
  }
  return NO_KINDS;
}

export const sortPref = createPref<SortMode>(STORAGE_KEYS.sort, (raw) => (raw === "mtime" ? "mtime" : "name"), (v) => v);
export const kindsPref = createPref<FileKind[]>(STORAGE_KEYS.kinds, parseKinds, (v) => JSON.stringify(v));
export const changedOnlyPref = createPref<boolean>(STORAGE_KEYS.changedOnly, (raw) => raw === "1", (on) => (on ? "1" : "0"));
