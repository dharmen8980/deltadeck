// Pure decisions behind the tree's file operations: drag-to-move targets and
// "Duplicate" names.

import { basename, dirname } from "../files/paths.ts";
import { MAX_DUPLICATE_TRIES } from "./constants.ts";

export const joinPath = (dir: string, name: string) => (dir ? `${dir}/${name}` : name);

/** "notes.md" -> ["notes", ".md"]; a leading dot is part of the stem. */
export function stemSplit(name: string): [string, string] {
  const i = name.lastIndexOf(".");
  return i > 0 ? [name.slice(0, i), name.slice(i)] : [name, ""];
}

/** A row dropped on folder `toDir`: nothing to do, refused (a folder into itself), or the new path. */
export type DropMove = { kind: "same" } | { kind: "into-self" } | { kind: "move"; to: string };

export function dropMovePlan(from: string, toDir: string, isDir: boolean): DropMove {
  if (dirname(from) === toDir) return { kind: "same" };
  if (isDir && (toDir === from || toDir.startsWith(`${from}/`))) return { kind: "into-self" };
  return { kind: "move", to: joinPath(toDir, basename(from)) };
}

/** First free "<stem> copy<ext>", "<stem> copy 2<ext>", … up to "copy 99". */
export function duplicateName(path: string, taken: (path: string) => boolean): string {
  const [stem, ext] = stemSplit(basename(path));
  let candidate = `${stem} copy${ext}`;
  for (let i = 2; taken(joinPath(dirname(path), candidate)) && i < MAX_DUPLICATE_TRIES; i++) candidate = `${stem} copy ${i}${ext}`;
  return candidate;
}

/** "docs/a.md" -> "docs/a (restored).md": the suggestion when a trashed item's old place is taken. */
export function restoredName(path: string): string {
  const slash = path.lastIndexOf("/");
  const [stem, ext] = stemSplit(path.slice(slash + 1));
  return `${path.slice(0, slash + 1)}${stem} (restored)${ext}`;
}
