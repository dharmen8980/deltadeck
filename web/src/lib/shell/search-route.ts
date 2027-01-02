// Where a search result opens (pure, no "@/" imports: unit tested with node --test).
import type { FileKind } from "../api/types/files.ts";
import type { ContentMatch } from "../api/types/search.ts";

export interface SearchTargetLike {
  path: string;
  kind: FileKind;
  match?: Pick<ContentMatch, "line" | "text">;
  query: string;
}

/** Longest line text passed on as the highlight anchor. */
export const SEARCH_HLL_MAX = 200;

/** Line views jump to the matched line; rendered views highlight the query near the matched text. */
export function searchRoute(t: SearchTargetLike): { hash: string } | { hl: string; hll: string } | undefined {
  if (t.match && (t.kind === "text" || t.kind === "code" || t.kind === "json")) return { hash: `L${t.match.line}` };
  if (t.match && (t.kind === "markdown" || t.kind === "mermaid" || t.kind === "docx"))
    return { hl: t.query, hll: t.match.text.trim().slice(0, SEARCH_HLL_MAX) };
  return undefined;
}
