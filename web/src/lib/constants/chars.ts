// Character codes and Unicode limits for scanning text by charCodeAt. No imports: shared by
// tested lib modules.

export const TAB_CODE = 9;
export const LF_CODE = 10;
export const CR_CODE = 13;
/** The first and last UTF-16 high (leading) surrogate: a code point above U+FFFF starts here. */
export const HIGH_SURROGATE_MIN = 0xd800;
export const HIGH_SURROGATE_MAX = 0xdbff;
/** The largest Unicode code point (numeric character references above it stay as written). */
export const MAX_CODE_POINT = 0x10ffff;
/** Radix of percent-escapes and hexadecimal character references. */
export const HEX_RADIX = 16;
