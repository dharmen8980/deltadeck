// The review basket's per-change buttons: which change a marked element stands for, and where the
// buttons sit on screen (components/review/basket-targets.tsx). Relative `.ts` imports: unit tested.

import { CHANGE_SCROLL_OFFSET_PX } from "../constants/layout.ts";
import type { HunkTarget } from "./hunks.ts";

/** Buttons this far (px) above the covered top of the view still count as on screen. */
const HEADER_SLACK_PX = 40;
/** The toggle's left edge, this far (px) left of the change's visible right edge. */
const BUTTON_INSET_PX = 26;
/** Removal markers are a line: the buttons sit on it. Lines get them just below their top. */
const MARKER_LIFT_PX = 10;
const LINE_DROP_PX = 2;

/** What a marked element says about its change (lib/review/hunks.ts hunkFinder). */
export function targetOf(el: Pick<HTMLElement, "dataset" | "id">): HunkTarget | null {
  const before = el.dataset.removedBefore;
  if (before !== undefined) return { removedBefore: before === "end" ? null : Number(before) };
  const lines = el.dataset.changeLines;
  if (lines) {
    const [s, e] = lines.split("-").map(Number);
    return { lines: [s, e] };
  }
  const n = el.dataset.line ?? (el.id.startsWith("L") ? el.id.slice(1) : undefined);
  return n ? { line: Number(n) } : null;
}

/** The visible right edge of a code line (its scroll box), or the element's own. */
function rightEdge(el: HTMLElement): number {
  const box = el.closest<HTMLElement>(".code-lines, .text-lines");
  return Math.min(el.getBoundingClientRect().right, box ? box.getBoundingClientRect().right : Infinity);
}

/** Where the buttons of the change `el` go (viewport px; the toggle's left edge). */
export function buttonSpot(el: HTMLElement): { top: number; left: number } {
  const top = el.getBoundingClientRect().top + (el.dataset.removedBefore !== undefined ? -MARKER_LIFT_PX : LINE_DROP_PX);
  return { top, left: rightEdge(el) - BUTTON_INSET_PX };
}

/** Whether a button at `top` is on screen (below the header) in a view `viewportHeight` tall. */
export const inView = (top: number, viewportHeight = window.innerHeight): boolean =>
  top > CHANGE_SCROLL_OFFSET_PX - HEADER_SLACK_PX && top < viewportHeight;
