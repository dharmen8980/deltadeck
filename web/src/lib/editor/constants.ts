// Editor completion limits (lib/editor/completions.ts).

/** document words shorter than this are not offered */
export const DOC_WORD_MIN_CHARS = 3;
/** prefixes longer than this are not sent to /api/complete */
export const NAME_PREFIX_MAX_CHARS = 64;
/** headings of other markdown documents kept for `#` anchor completion */
export const HEADING_CACHE_MAX = 20;
/** project names rank below the document's words: definitions first, then other names */
export const NAME_BOOST_DEF = -1;
export const NAME_BOOST_OTHER = -2;
