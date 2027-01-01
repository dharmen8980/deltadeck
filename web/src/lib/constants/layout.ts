// Layout values shared by several views. No imports: shared by tested lib modules.

/** Space kept above a change scrolled into view (the sticky header and banner). Pairs with
 * `scroll-margin-top: 6rem` on change marks in app/globals.css: keep the two equal. */
export const CHANGE_SCROLL_OFFSET_PX = 96;
/** One animation frame at 60 Hz, for timers standing in for a frame or idle callback. */
export const FRAME_MS = 16;
