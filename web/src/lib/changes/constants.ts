// "Changed since you last looked" limits and timings. Relative imports only: reached from tested modules.

import { KIB, MIB } from "../constants/units.ts";

/** Mirrors the server's docx.DOCX_MAX: /api/docx answers 413 above it (CONTENT_MAX, the text
 * limit, sits in change-rules.ts next to its importers). */
export const DOCX_MAX = 20 * MIB;

/** Browsers cap keepalive request bodies at 64 KiB (all in-flight ones together). */
export const KEEPALIVE_MAX = 60 * KIB;
/** JSON escaping takes at most this many bytes per UTF-16 unit ("\u001f") */
export const JSON_ESCAPE_WORST_FACTOR = 6;
/** UTF-8 takes at most this many bytes per UTF-16 unit */
export const UTF8_MAX_BYTES_PER_UNIT = 3;
/** room for the rest of a commit body (keys, numbers, punctuation) */
export const KEEPALIVE_ENVELOPE_BYTES = KIB;

/** mtimes (seconds) closer than this are the same */
export const MTIME_EPSILON_S = 0.001;
/** a file modified within this many ms of the history's start is not new */
export const MTIME_EPSILON_MS = 1;

/**
 * What's new summary loader defaults: jobs at once (each is a content fetch, a snapshot fetch and
 * a diff), cached summaries, retry delay of a failed job
 */
export const FEED_CONCURRENCY = 3;
export const FEED_CACHE_MAX = 500;
export const FEED_RETRY_MS = 3000;
/**
 * Budget of each diff of a What's new row (ms), well under the banner's: the diffs run on the main
 * thread, so a screenful of big rewrites must not freeze the page. Beyond it the row says "too many
 * changes to compare quickly"; the banner computes the full summary when the file is opened.
 */
export const FEED_DIFF_TIMEOUT_MS = 200;

/** The open file's live refetches are spaced at least this far apart (ms) while it keeps changing. */
export const CHANGES_REFETCH_GAP_MS = 2000;
/** Retry delay (ms) of the open file's fetch after a network failure (server restarting, stream reconnecting). */
export const CHANGES_RETRY_MS = 3000;

/** An expected own save that never shows up (Done without saving) stops counting after this (ms). */
export const OWN_WRITE_TTL_MS = 30_000;
/** On resync, local records this recent (ms) survive even if the server does not have them yet (a write in flight). */
export const IN_FLIGHT_MS = 10_000;
/** Root path length assumed for the keepalive size check while no store is open. */
export const ROOT_LENGTH_FALLBACK = 4096;
