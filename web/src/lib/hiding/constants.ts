// Hiding client limits and timings.

/** Paths per POST (the server takes at most limits.max_paths, 500). */
export const PATH_BATCH = 200;
/** Paths per /api/hiding/count request (the server takes 1 to 50). */
export const COUNT_BATCH = 50;
/** From sending an update of ours until this long after its answer, "change" events (they carry no
 * client id, and can arrive before the answer) are most likely its echo: the Hidden files dialog
 * keeps its file counts (unaffected by showing or hiding other items) rather than ask them all again. */
export const OWN_ECHO_MS = 3000;
/** An optimistic hide is dropped this long after its update answered (the server changed nothing, say). */
export const OPTIMISTIC_MAX_MS = 15_000;
