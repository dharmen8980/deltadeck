// What a live change event means for the client (pure, no "@/" imports: unit tested with node --test).
import type { ChangeEvent } from "../api/types/files.ts";

/** Paths whose cached text must be dropped: added, modified, deleted, then each rename's from and to. */
export function touchedPaths(ev: ChangeEvent): string[] {
  const out = [...ev.added, ...ev.modified, ...ev.deleted];
  for (const r of ev.renames) out.push(r.from, r.to);
  return out;
}

export type OpenFileChange =
  | { type: "renamed"; to: string }
  | { type: "added" }
  | { type: "deleted" }
  | { type: "modified" };

/** What happened to the open file `cur`, first match wins: moved (renames are inferred server-side,
 * no client guessing), added back, deleted (itself or a parent folder), modified. */
export function openFileChange(ev: ChangeEvent, cur: string): OpenFileChange | null {
  const rename = ev.renames.find((r) => r.from === cur);
  if (rename) return { type: "renamed", to: rename.to };
  if (ev.added.includes(cur)) return { type: "added" };
  if (ev.deleted.some((d) => d === cur || cur.startsWith(`${d}/`))) return { type: "deleted" };
  if (ev.modified.includes(cur)) return { type: "modified" };
  return null;
}
