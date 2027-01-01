// The basket as one markdown prompt for an AI agent. Pure (no DOM, no React, no "@/" imports):
// unit tested with node --test.

import { REVIEW_DIFF_TIMEOUT_MS } from "../diff/constants.ts";
import { diffLineRows } from "../diff/line-diff.ts";
import { plural } from "../files/format.ts";
import { groupByFile, type BasketItem } from "./basket-item.ts";
import type { ReviewChangeKind } from "./hunks.ts";

export const PROMPT_INTRO = "Review feedback on recent changes. For each item, revise as noted.";

const CHANGE_WORD: Record<ReviewChangeKind, string> = { added: "added", modified: "edited", removed: "removed" };

/** Unified diff lines (no header) of the before and after text: context " ", removed "-", added "+". */
export function diffBody(before: string, after: string): string {
  if (!before) return after.split("\n").map((l) => `+${l}`).join("\n");
  if (!after) return before.split("\n").map((l) => `-${l}`).join("\n");
  const d = diffLineRows(before, after, { normalize: true, timeoutMs: REVIEW_DIFF_TIMEOUT_MS });
  if (!d) return [...before.split("\n").map((l) => `-${l}`), ...after.split("\n").map((l) => `+${l}`)].join("\n");
  return d.rows.map((r) => `${r.type === "del" ? "-" : r.type === "add" ? "+" : " "}${r.text}`).join("\n");
}

/** The shortest code fence (CommonMark). */
const MIN_FENCE = 3;

/** A code fence longer than any run of backticks in `text`. */
function fenceFor(text: string): string {
  let longest = 0;
  for (const m of text.matchAll(/`+/g)) longest = Math.max(longest, m[0].length);
  return "`".repeat(Math.max(MIN_FENCE, longest + 1));
}

/**
 * The whole basket as one markdown prompt: an intro line, then per file its items with a diff and
 * the note. `pathPrefix` (the open folder's place in its git repo) makes the paths repo-relative,
 * which is where an agent usually runs. `quick` (one change copied on its own, with the instruction typed
 * after pasting) leaves out the intro and the default note.
 */
export function buildPrompt(items: readonly BasketItem[], pathPrefix = "", quick = false): string {
  const out = quick ? [] : [PROMPT_INTRO];
  let n = 0;
  for (const g of groupByFile(items)) {
    out.push("", `## ${pathPrefix}${g.path}`);
    for (const it of g.items) {
      n++;
      const body = diffBody(it.before, it.after);
      const fence = fenceFor(body);
      out.push("", `### ${n}. ${it.location} (${CHANGE_WORD[it.change]})`, "", `${fence}diff`, body, fence);
      const cut = [
        it.beforeMore ? `${plural(it.beforeMore, "more line")} of the old text` : null,
        it.afterMore ? `${plural(it.afterMore, "more line")} of the new text` : null,
      ].filter(Boolean);
      if (cut.length) out.push(`(Not shown: ${cut.join(", ")}.)`);
      const note = it.note.trim();
      if (note || !quick) out.push("", note ? `Note: ${note}` : "Note: none; check this change and fix anything wrong.");
    }
  }
  return `${out.join("\n").replace(/^\n/, "")}\n`;
}
