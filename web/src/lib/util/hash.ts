// A fast non-cryptographic hash for cache keys and ids. No imports: shared by tested lib modules.

const FNV_OFFSET_BASIS = 0x811c9dc5;
const FNV_PRIME = 0x01000193;
const BASE_36 = 36;

/** 32-bit FNV-1a over the UTF-16 code units, in base 36. Ids built from it are kept (review
 * basket items): the output must never change. */
export function fnv1a36(s: string): string {
  let h = FNV_OFFSET_BASIS;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), FNV_PRIME);
  return (h >>> 0).toString(BASE_36);
}
