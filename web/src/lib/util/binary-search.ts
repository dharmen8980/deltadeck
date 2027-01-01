// Binary searches over sorted data. No imports: shared by tested lib modules.

/** The first index in [0, count) for which `pred` is false (`pred` is true, then false), or count. */
export function lowerBoundBy(count: number, pred: (i: number) => boolean): number {
  let lo = 0;
  let hi = count;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (pred(mid)) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/** First index i with sorted[i] >= value (sorted.length when none). */
export const lowerBound = (sorted: ArrayLike<number>, value: number): number => lowerBoundBy(sorted.length, (i) => sorted[i] < value);

/** First index i with sorted[i] > value (sorted.length when none). */
export const upperBound = (sorted: ArrayLike<number>, value: number): number => lowerBoundBy(sorted.length, (i) => sorted[i] <= value);
