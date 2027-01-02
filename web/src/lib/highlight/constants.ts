// Syntax highlighting limits and timings (loader, render, warm, highlight-plan).
// Relative imports only: unit-tested modules import it by relative path.

import { KIB } from "../constants/units.ts";

/** Above this size we do not syntax highlight; the plain/large-file viewer is used instead. */
export const HIGHLIGHT_MAX_BYTES = 300 * KIB;

/** Highlighted code blocks (markdown fences) kept: entries and HTML characters. */
export const BLOCK_CACHE_MAX_ENTRIES = 300;
export const BLOCK_CACHE_MAX_BYTES = 4_000_000;
/** Highlighted texts (CodeLines) kept: entries and HTML characters of all their lines. */
export const LINES_CACHE_MAX_ENTRIES = 12;
export const LINES_CACHE_MAX_BYTES = 24_000_000;

/** About a screenful: the lines highlighted before the page gets a turn. */
export const FIRST_LINES = 100;
/** Lines tokenized above a provisional window, so a construct opened just above it is seen. */
export const CONTEXT_LINES = 50;
/** Work per slice after the first, in ms. */
export const SLICE_MS = 8;
/** The fewest and most lines of one slice (nextChunkLines). */
export const CHUNK_MIN_LINES = 10;
export const CHUNK_MAX_LINES = 2000;

/** warmHighlighter waits for an idle period at most this long before each step... */
export const WARM_IDLE_TIMEOUT_MS = 3000;
/** ...or this long where there is no requestIdleCallback. */
export const WARM_IDLE_FALLBACK_MS = 50;
