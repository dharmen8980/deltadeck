"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { api, errorMessage, type TextResponse, type TextSegment } from "@/lib/api";
import { computeGaps, MAX_CHUNK, mergeSegments, type Seg } from "@/lib/markdown/text-segments";
import { RELOAD_REFETCH_MAX } from "@/components/viewers/text/constants";

export interface TextState {
  path: string;
  size: number;
  segs: Seg[];
  /** a new text (the first load, a reload), not a part of the same one loaded */
  gen: number;
}

/**
 * The loaded parts of the text at `path` (components/viewers/text/text-viewer.tsx): head and tail
 * first, more on request, and the chunk around a `#L<n>` target that is not loaded yet, which is
 * scrolled to once it renders.
 */
export function useTextSegments(path: string, reloadKey: number, target: number | null) {
  const [state, setState] = useState<TextState | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const requestedLines = useRef(new Set<number>());

  const applyResponse = useCallback((r: TextResponse, replace: boolean) => {
    setState((prev) => {
      const base = !replace && prev && prev.path === r.path ? prev.segs : [];
      const gen = (prev?.gen ?? 0) + (replace || !prev || prev.path !== r.path ? 1 : 0);
      return { path: r.path, size: r.size, segs: mergeSegments(base, r.segments), gen };
    });
  }, []);

  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  // Initial load. When the file changes on disk (reloadKey), reload in place:
  // fetch head+tail again and re-request every byte range the reader had
  // loaded, so "Load 256 KB" chunks and #L jumps survive (e.g. a growing log).
  // Only if the file shrank do we start over.
  useEffect(() => {
    const ctrl = new AbortController();
    const prev = stateRef.current && stateRef.current.path === path ? stateRef.current : null;
    (async () => {
      const r = await api.textInitial(path, ctrl.signal);
      if (!prev || r.size < prev.size) {
        requestedLines.current.clear();
        setError(null);
        applyResponse(r, true);
        return;
      }
      const have = mergeSegments([], r.segments);
      const covered = (pos: number) => have.find((sg) => sg.start <= pos && pos < sg.end);
      const extra: TextSegment[] = [];
      let budget = RELOAD_REFETCH_MAX;
      for (const seg of prev.segs) {
        let pos = seg.start;
        while (pos < seg.end && budget > 0) {
          const c = covered(pos);
          if (c) {
            pos = c.end;
            continue;
          }
          // start one byte early so the server's snap-forward lands exactly on `pos`
          const from = Math.max(0, pos - 1);
          const length = Math.min(MAX_CHUNK, seg.end - from);
          const rr = await api.textRange(path, from, length, ctrl.signal);
          const got = rr.segments[0];
          if (!got || got.end <= pos) break;
          extra.push(got);
          budget -= got.end - got.start;
          pos = got.end;
        }
      }
      setError(null);
      applyResponse({ ...r, segments: [...r.segments, ...extra] }, true);
    })().catch((e) => {
      if ((e as Error).name !== "AbortError") setError(e);
    });
    return () => ctrl.abort();
  }, [path, reloadKey, applyResponse]);

  const current = state && state.path === path ? state : null;
  const gaps = useMemo(() => (current ? computeGaps(current.segs, current.size) : []), [current]);

  const targetLoaded = useMemo(() => {
    if (!current || target === null) return true;
    return current.segs.some((s) => target >= s.start_line && target < s.start_line + s.lines.length);
  }, [current, target]);

  // '#L<n>' pointing into an unloaded region: fetch the chunk around that line.
  useEffect(() => {
    if (!current || target === null || targetLoaded || gaps.length === 0) return;
    if (requestedLines.current.has(target)) return;
    requestedLines.current.add(target);
    const ctrl = new AbortController();
    api
      .textLine(path, target, ctrl.signal)
      .then((r) => applyResponse(r, false))
      .catch((e) => {
        if ((e as Error).name !== "AbortError") toast.error(`Could not load line ${target}: ${errorMessage(e)}`);
      });
    return () => ctrl.abort();
  }, [current, target, targetLoaded, gaps.length, path, applyResponse]);

  // Scroll to the target line once it is rendered (once per target, so live
  // reloads keep the reader's scroll position).
  const scrolledTo = useRef("");
  useEffect(() => {
    if (target === null || !targetLoaded) return;
    const key = `${path}#${target}`;
    if (scrolledTo.current === key) return;
    const el = document.getElementById(`L${target}`);
    if (!el) return;
    scrolledTo.current = key;
    el.scrollIntoView({ block: "center" });
  }, [target, targetLoaded, current?.segs, path]);

  /** Loads bytes `start`–`end` (at most MAX_CHUNK); `key` names the button that asked. */
  const loadRange = async (key: string, start: number, end: number) => {
    setBusy(key);
    try {
      const length = Math.min(MAX_CHUNK, Math.max(1, end - start));
      const r = await api.textRange(path, start, length);
      applyResponse(r, false);
    } catch (e) {
      toast.error(`Could not load more text: ${errorMessage(e)}`);
    } finally {
      setBusy(null);
    }
  };

  /** Loads the chunk around line `line` (a change in an unloaded part). */
  const loadChangeAt = async (key: string, line: number) => {
    setBusy(key);
    try {
      applyResponse(await api.textLine(path, line), false);
    } catch (e) {
      toast.error(`Could not load line ${line}: ${errorMessage(e)}`);
    } finally {
      setBusy(null);
    }
  };

  return { current, error, gaps, targetLoaded, stateRef, applyResponse, busy, loadRange, loadChangeAt };
}
