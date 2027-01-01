// n / p between the marked changes on screen (the change banner). Relative `.ts` imports only.

import { CHANGE_SCROLL_OFFSET_PX as TOP } from "../constants/layout.ts";
import { CHANGE_NAV_TARGETS } from "./change-selectors.ts";

/** A change this close (px) to the covered top of the view counts as the current one. */
const EDGE_SLACK_PX = 2;

/**
 * Scrolls to the next (1) or previous (-1) change below/above the top of the view (the first one
 * with `first`), wrapping around at the ends. False: no change on screen to go to.
 */
export function jumpToChange(dir: 1 | -1, first = false): boolean {
  const els = Array.from(document.querySelectorAll<HTMLElement>(CHANGE_NAV_TARGETS)).filter((el) => el.getClientRects().length > 0);
  if (!els.length) return false;
  const target = first
    ? els[0]
    : dir > 0
      ? els.find((el) => el.getBoundingClientRect().top > TOP + EDGE_SLACK_PX)
      : els.findLast((el) => el.getBoundingClientRect().top < TOP - EDGE_SLACK_PX);
  (target ?? (dir > 0 ? els[0] : els[els.length - 1])).scrollIntoView({ block: "start" });
  return true;
}
