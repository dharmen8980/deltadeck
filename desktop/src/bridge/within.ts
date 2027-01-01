// A deadline for any promise: a hung print page never answers, so every await on it is raced.

/** `p`, or a rejection with `err()` once `ms` has passed (the timer never outlives the race). */
export function within<T>(p: Promise<T>, ms: number, err: () => Error): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const t = new Promise<never>((_r, reject) => {
    timer = setTimeout(() => reject(err()), Math.max(0, ms));
  });
  p.catch(() => undefined); // a late rejection of the losing promise is not unhandled
  return Promise.race([p, t]).finally(() => clearTimeout(timer));
}
