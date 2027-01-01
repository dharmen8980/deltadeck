// Pure decisions behind the tree's file operations: drag-to-move targets and
// "Duplicate" names.

import { basename, dirname } from "./paths.ts";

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

/** "<stem> copy <n><ext>" stops before this n. */
const DUPLICATE_NUMBER_LIMIT = 100;

/** First free "<stem> copy<ext>", "<stem> copy 2<ext>", … up to "copy 99". */
export function duplicateName(path: string, taken: (path: string) => boolean): string {
  const [stem, ext] = stemSplit(basename(path));
  let candidate = `${stem} copy${ext}`;
  for (let i = 2; taken(joinPath(dirname(path), candidate)) && i < DUPLICATE_NUMBER_LIMIT; i++) candidate = `${stem} copy ${i}${ext}`;
  return candidate;
}
