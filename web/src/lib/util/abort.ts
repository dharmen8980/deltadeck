// Aborting async work the way fetch() does. No imports: shared by tested lib modules.

/** The error an aborted operation rejects with (callers test its name, "AbortError"). */
export const abortError = (): DOMException => new DOMException("Aborted", "AbortError");

/** Throws abortError() when `signal` has aborted. */
export function throwIfAborted(signal: AbortSignal | undefined): void {
  if (signal?.aborted) throw abortError();
}
