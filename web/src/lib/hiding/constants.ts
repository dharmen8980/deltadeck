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

// The Hidden files dialog.

/** Rows rendered per group before "Show N more". */
export const HIDDEN_PAGE = 200;
/** A refetch of the listing waits this long for more changes. */
export const RELOAD_DEBOUNCE_MS = 300;
/** File counts the server ran out of time for (null) are asked again after this long, this often. */
export const COUNT_RETRY_MS = 500;
export const COUNT_TRIES = 5;
/** Patterns per update (the server's limits.max_add). */
export const ADD_BATCH = 100;
/** Rows of /api/hiding/items (the server's ITEMS_MAX). */
export const HIDDEN_LIST_CAP = 5000;
/** Entries of one /api/hidden listing (the server's HIDDEN_LIST_MAX). */
export const HIDDEN_CHILDREN_CAP = 2000;
