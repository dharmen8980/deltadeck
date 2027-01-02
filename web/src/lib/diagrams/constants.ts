// Diagram limits: PNG export (canvas caps), the export backgrounds and the mermaid render cache.
// No imports: unit-tested modules import it by relative path.

/** PNG export scale: at most 2x, at least this much, within the canvas limits below. */
export const PNG_MIN_SCALE = 0.05;
export const PNG_MAX_SCALE = 2;
/** Largest canvas side and area browsers draw (16384 px a side, ~120 Mpx). */
export const CANVAS_MAX_SIDE = 16384;
export const CANVAS_MAX_PIXELS = 1.2e8;
/** Side of the tiny test render that tells whether a PNG can be made at all. */
export const PNG_PROBE_SIDE = 64;

/** Background of an exported diagram that sets none, by the theme it was drawn in. */
export const EXPORT_BG = { light: "#ffffff", dark: "#171717" };

/** Rendered mermaid diagrams kept: entries and SVG characters. */
export const MERMAID_CACHE_ENTRIES = 40;
export const MERMAID_CACHE_CHARS = 8_000_000;
