// Find in the open file: limits and timings (core, run, keys, skip, dom, targets).
// Imports only byte units: unit-tested modules and the find worker import it by relative path.

import { MIB } from "../constants/units.ts";

/** Most matches kept (and highlighted); the counter says "5,000+" past it. */
export const FIND_MAX_MATCHES = 5000;
/** Time budget of one search (checked between matches; the worker also has a hard timeout). */
export const FIND_BUDGET_MS = 400;
/** The budget is checked every this many matches in a line, and every this many lines. */
export const DEADLINE_CHECK_EVERY = 256;
export const LINE_DEADLINE_CHECK_EVERY = 64;
/** Longest regex error message shown in the bar. */
export const ERROR_MESSAGE_MAX = 120;

/** Plain queries on texts up to this size run on this thread (no copy to the worker). */
export const MAIN_THREAD_MAX = MIB;
/** A search still running after this long stops the worker and is reported as too slow. */
export const FIND_HARD_TIMEOUT_MS = 2000;

/** Longest query taken from the selection. */
export const SEED_MAX = 200;
/** How long after a find shortcut the same desktop menu command is taken as its echo. */
export const MENU_ECHO_MS = 400;

/** Content changes coalesced before searching rendered text again, or repainting lines and cells. */
export const DOM_REFRESH_DEBOUNCE_MS = 200;
export const LINES_REFRESH_DEBOUNCE_MS = 30;
export const CELLS_REFRESH_DEBOUNCE_MS = 30;

/** A match closer than this to a side of an inner scroll box is scrolled towards its middle. */
export const SCROLL_EDGE_PX = 24;
/** Room kept under a match at the bottom of the window. */
export const VIEWPORT_BOTTOM_PAD_PX = 16;
/** A match below this share of the window height is scrolled up to the middle. */
export const REVEAL_MAX_VIEWPORT_SHARE = 0.75;

/** Space under the sticky header (a viewer toolbar), and the inset when there is no header. */
export const HEADER_GAP_PX = 40;
export const DEFAULT_TOP_INSET_PX = 56;
/** Space under the find bar. */
export const FIND_BAR_GAP_PX = 8;
