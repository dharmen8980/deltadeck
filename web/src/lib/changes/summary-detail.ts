// What changed, in a few words and coloured counts: shared by the change banner and the What's new
// feed (components/changes/change-summary.tsx renders it). Relative `.ts` imports: unit tested.

import type { ChangeSummary } from "../diff/summary.ts";
import { formatBytes, plural } from "../files/format.ts";

export type SummaryDetail = {
  text: string;
  parts?: { n: number; label: string; dot: string }[];
  /** shown before the parts */
  lead?: string;
};

/** Lines or blocks by kind, in the colours of the marks in the code and the article. */
const kindParts = (k: { added: number; modified: number; removed: number }) =>
  [
    { n: k.added, label: "added", dot: "bg-emerald-500" },
    { n: k.modified, label: "edited", dot: "bg-amber-500" },
    { n: k.removed, label: "removed", dot: "bg-red-500" },
  ].filter((p) => p.n > 0);

/** What changed, in a few words. */
export function summaryDetail(s: ChangeSummary): SummaryDetail {
  switch (s.type) {
    case "blocks":
      // Same colours as the marks in the article; "blocks" = paragraphs, headings, lists, tables, code.
      return {
        text: `${plural(s.total, "block")} changed`,
        parts: kindParts(s),
      };
    case "lines": {
      const text = `${plural(s.changes, "change")}, +${s.added} −${s.removed} lines`;
      if (!s.kinds) return { text };
      // Code and text: lines by kind, in the colours of the marks in the code.
      return { text, parts: kindParts(s.kinds) };
    }
    case "whitespace":
      // Code and text mark whitespace-only lines too (indentation matters): the counts match them.
      return s.kinds
        ? { text: "only whitespace changed", lead: "only whitespace changed ·", parts: kindParts(s.kinds) }
        : { text: "only whitespace changed" };
    case "same":
      return { text: "same text, only rewritten" };
    case "too-many":
      return { text: "too many changes to compare quickly" };
    case "new":
      return { text: "new file" };
    case "size": {
      const size = s.delta === 0 ? "size unchanged" : `${s.delta > 0 ? "grew by" : "shrank by"} ${formatBytes(Math.abs(s.delta))}`;
      if (s.tooLarge) return { text: `${size} · too large to compare` };
      return { text: s.noCopy ? `${size} · no earlier copy saved to compare` : size };
    }
  }
}
