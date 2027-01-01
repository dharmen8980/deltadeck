"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { AlertTriangleIcon, DownloadIcon } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { errorMessage, rawUrl, type FileInfo } from "@/lib/api";

export interface ViewerProps {
  file: FileInfo;
  /** Increments when the file changed on disk; viewers refetch in place. */
  reloadKey: number;
}

// What the find bar says where there is no text to search (a "none" find source).
export const NO_FIND_PDF = "No text to search here: click into the PDF and use its own find";
export const NO_FIND_IMAGE = "No text to search in an image";
export const NO_FIND_BINARY = "No text to search: this file cannot be previewed";

export function ViewerError({
  title = "Could not display this file",
  message,
  file,
  children,
}: {
  title?: string;
  message: string;
  file?: FileInfo;
  children?: ReactNode;
}) {
  return (
    <div className="p-6">
      <Alert variant="destructive">
        <AlertTriangleIcon />
        <AlertTitle>{title}</AlertTitle>
        <AlertDescription>
          <p className="break-words">{message}</p>
          {children}
          {file ? (
            <Button asChild variant="outline" size="sm" className="mt-2">
              <a href={rawUrl(file.path)} download={file.name}>
                <DownloadIcon /> Download raw file
              </a>
            </Button>
          ) : null}
        </AlertDescription>
      </Alert>
    </div>
  );
}

export function ViewerLoading({ lines = 10 }: { lines?: number }) {
  return (
    <div className="space-y-2 p-6" aria-busy="true" aria-label="Loading">
      <Skeleton className="h-7 w-1/3" />
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton key={i} className="h-4" style={{ width: `${55 + ((i * 37) % 45)}%` }} />
      ))}
    </div>
  );
}

export interface AsyncState<T> {
  data: T | null;
  error: unknown;
  loading: boolean;
}

/**
 * Fetch helper that keeps the previous data while a reload is in flight (so a
 * live re-render does not flash a skeleton or lose the scroll position).
 * `key` identifies the resource; data is cleared only when the key changes. A new `variant`
 * (e.g. another page of the same table) refetches and keeps the data meanwhile, like a reload.
 * `peek` returns cached data for the current key and variant, shown instead of fetching (a reload
 * always fetches). It is rendered in a task of its own: opening a file is a synchronous render
 * (the route), and a heavy viewer with its effects would otherwise hold the first paint back. With
 * `revalidate` (cheap data) it is shown on the very first render, then fetched and replaced.
 */
export function useAsync<T>(
  key: string,
  reloadKey: number,
  fn: (signal: AbortSignal) => Promise<T>,
  variant = "",
  peek?: () => T | undefined,
  revalidate = false,
): AsyncState<T> {
  const [state, setState] = useState<AsyncState<T> & { key: string; variant: string }>(() => {
    const hit = revalidate ? peek?.() : undefined;
    return hit !== undefined
      ? { data: hit, error: null, loading: false, key, variant }
      : { data: null, error: null, loading: true, key, variant };
  });
  const fnRef = useRef(fn);
  const peekRef = useRef(peek);
  useEffect(() => {
    fnRef.current = fn;
    peekRef.current = peek;
  });
  const reloadRef = useRef(reloadKey);

  useEffect(() => {
    const reload = reloadRef.current !== reloadKey;
    reloadRef.current = reloadKey;
    const hit = reload ? undefined : peekRef.current?.();
    if (hit !== undefined) {
      const next = { data: hit, error: null, loading: false, key, variant };
      if (!revalidate) {
        const t = setTimeout(() => setState(next), 0);
        return () => clearTimeout(t);
      }
      setState(next);
    }
    const ctrl = new AbortController();
    if (hit === undefined)
      setState((s) =>
        s.key === key ? { ...s, loading: true, variant } : { data: null, error: null, loading: true, key, variant },
      );
    fnRef
      .current(ctrl.signal)
      .then((data) => {
        if (!ctrl.signal.aborted) setState({ data, error: null, loading: false, key, variant });
      })
      .catch((error) => {
        if (ctrl.signal.aborted || (error as Error)?.name === "AbortError") return;
        // a cached copy that could not be confirmed (deleted, now refused) is not kept on screen
        setState((s) => ({ data: s.key === key && hit === undefined ? s.data : null, error, loading: false, key, variant }));
      });
    return () => ctrl.abort();
  }, [key, reloadKey, variant, revalidate]);

  if (state.key !== key || state.variant !== variant) {
    // Opened again: the cached copy on the very first render, before the effect runs.
    const hit = revalidate ? peek?.() : undefined;
    if (hit !== undefined) return { data: hit, error: null, loading: false };
    if (state.key !== key) return { data: null, error: null, loading: true };
  }
  return state;
}

export { errorMessage };
