// Layout values shared by several views. No imports: shared by tested lib modules.

/** Space kept above a change scrolled into view (the sticky header and banner). Source of
 * `--change-scroll-offset` (6rem) in styles/scroll-offsets.css; a test keeps the two equal. */
export const CHANGE_SCROLL_OFFSET_PX = 96;
/** One animation frame at 60 Hz, for timers standing in for a frame or idle callback. */
export const FRAME_MS = 16;
