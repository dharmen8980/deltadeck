"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { WrapTextIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useRoute } from "@/hooks/use-route";
import { useTextSegments } from "@/hooks/viewers/use-text-segments";
import { api, errorMessage, rawText } from "@/lib/api";
import { formatBytes } from "@/lib/files/format";
import { cn } from "@/lib/utils";
import { useLineMarks } from "@/hooks/changes/use-line-marks";
import { useFindId, useFindSource } from "@/components/find/use-find-source";
import { lineAtViewportTop } from "@/lib/find/skip";
import { parseLineHash } from "@/lib/highlight/code-lines";
import { HIGHLIGHT_MAX_BYTES } from "@/lib/highlight/constants";
import { clearWordHighlights, setWordHighlights, textRanges } from "@/lib/diff/code-marks-dom";
import { anchorsBetween, type LineMarks } from "@/lib/diff/line-marks";
import { computeGaps } from "@/lib/markdown/text-segments";
import { ViewerError, ViewerLoading, type ViewerProps } from "../common";
import { AUTO_CHANGE_LOADS, FIND_TEXT_MAX } from "./constants";
import { GapControls } from "./gap-controls";
import { OpenRunsCtx, type SegMarks } from "./removed-lines";
import { SegmentView } from "./segment-view";

/**
 * The chunked text view. `marks`: the changes since the last view when the caller has them
 * (the code viewer's large-file path); otherwise they are taken from the open file's state.
 */
export function TextViewer({ file, reloadKey, marks: given }: ViewerProps & { marks?: LineMarks | null }) {
  const { hash, setHash } = useRoute();
  const target = parseLineHash(hash);
  const { current, error, gaps, targetLoaded, stateRef, applyResponse, busy, loadRange, loadChangeAt } = useTextSegments(
    file.path,
    reloadKey,
    target,
  );
  const [wrap, setWrap] = useState(false);

  const onLineClick = useCallback((n: number) => setHash(`L${n}`, true), [setHash]);

  // ---------- changes since the last view ----------
  const full = file.size <= HIGHLIGHT_MAX_BYTES;
  const own = useLineMarks(undefined, { words: full, skip: given !== undefined });
  const marks = given !== undefined ? given : own;
  const [opened, setOpened] = useState<{ of: LineMarks | null; runs: ReadonlySet<number> }>({ of: null, runs: new Set() });
  const openRuns = opened.of === marks ? opened.runs : null;
  const onToggle = useCallback(
    (run: number) =>
      setOpened((o) => {
        const runs = new Set(o.of === marks ? o.runs : []);
        if (!runs.delete(run)) runs.add(run);
        return { of: marks, runs };
      }),
    [marks],
  );
  const cm = useMemo<SegMarks | null>(() => {
    if (!marks) return null;
    const removedAt = new Map<number | null, number>();
    marks.removed.forEach((r, i) => removedAt.set(r.beforeLine, i));
    return { marks, removedAt, anchors: new Set(marks.anchors), full };
  }, [marks, full]);
  const openCtx = useMemo(() => ({ open: openRuns ?? new Set<number>(), onToggle }), [openRuns, onToggle]);

  // Lines of each gap (between the loaded segments), and the changes in them.
  const gapLines = useMemo(() => {
    const out = new Map<number, { from: number; to: number; anchors: number[] }>();
    if (!current || !marks) return out;
    for (const g of gaps) {
      const prev = current.segs.findLast((sg) => sg.end <= g.start);
      const next = current.segs.find((sg) => sg.start >= g.end);
      const from = prev ? prev.start_line + prev.lines.length : 1;
      const to = next ? next.start_line - 1 : marks.lineCount;
      out.set(g.start, { from, to, anchors: anchorsBetween(marks.anchors, from, to) });
    }
    return out;
  }, [current, gaps, marks]);

  // Changes in unloaded lines: load the chunks around the first few (one at a time), so they are
  // marked and n / p reach them; the others' gaps say so and load on request.
  const autoLoaded = useRef<{ of: LineMarks | null; lines: Set<number> }>({ of: null, lines: new Set() });
  useEffect(() => {
    if (!marks) return;
    if (autoLoaded.current.of !== marks) autoLoaded.current = { of: marks, lines: new Set() };
    const done = autoLoaded.current.lines;
    if (done.size >= AUTO_CHANGE_LOADS) return;
    let line: number | undefined;
    for (const g of gapLines.values()) {
      line = g.anchors.find((n) => !done.has(n));
      if (line !== undefined) break;
    }
    if (line === undefined) return;
    done.add(line);
    const ctrl = new AbortController();
    api
      .textLine(file.path, line, ctrl.signal)
      .then((r) => applyResponse(r, false))
      .catch((e) => {
        if ((e as Error).name === "AbortError") done.delete(line);
      });
    return () => ctrl.abort();
  }, [marks, gapLines, file.path, applyResponse]);

  const linesRef = useRef<HTMLDivElement>(null);
  const segs = current?.segs;

  // Find in the file (components/find/): the whole text, also the parts not loaded (read in one
  // go from /api/raw); going to a match there loads its chunk.
  const findId = useFindId();
  const findChanged = useFindSource(
    () => ({
      kind: "lines",
      root: () => linesRef.current,
      key: () => {
        const st = stateRef.current;
        return `${findId}:${st ? st.gen : "-"}`;
      },
      text: async (signal) => {
        const st = stateRef.current;
        if (!st) return { text: "" };
        if (computeGaps(st.segs, st.size).length === 0) return { text: st.segs.map((sg) => sg.text).join("") };
        const r = await rawText(file.path, FIND_TEXT_MAX, signal);
        return { text: r.text, note: r.truncated ? `Searched the first ${formatBytes(FIND_TEXT_MAX)} of ${formatBytes(st.size)}` : undefined };
      },
      lines: (root) => {
        const map = new Map<number, HTMLElement>();
        root.querySelectorAll<HTMLElement>(".text-line").forEach((el) => {
          const body = el.querySelector<HTMLElement>(".text-line-body");
          if (body) map.set(Number(el.id.slice(1)), body);
        });
        return (n) => map.get(n) ?? null;
      },
      lineAtTop: (root) => {
        const el = lineAtViewportTop(root, ".text-line");
        return el ? Number(el.id.slice(1)) || null : null;
      },
      ensureLine: async (n) => {
        applyResponse(await api.textLine(file.path, n), false);
      },
    }),
    [findId, file.path, applyResponse],
  );
  const gen = current?.gen;
  useEffect(() => {
    if (gen !== undefined) findChanged();
  }, [gen, findChanged]);
  // Changed words: CSS custom highlights over the rendered lines (no extra elements).
  useEffect(() => {
    const root = linesRef.current;
    if (!root || !marks || !full || !marks.words.size || !segs) return;
    const owner = {};
    const ranges: Range[] = [];
    for (const [n, spans] of marks.words) {
      const body = root.querySelector<HTMLElement>(`[id="L${n}"] .text-line-body`);
      if (body) ranges.push(...textRanges(body, spans));
    }
    setWordHighlights(owner, ranges);
    return () => clearWordHighlights(owner);
  }, [marks, full, segs]);

  if (!current) {
    if (error) return <ViewerError message={errorMessage(error)} file={file} />;
    return <ViewerLoading />;
  }

  const loadedBytes = current.segs.reduce((n, s) => n + (s.end - s.start), 0);
  const lastSeg = current.segs[current.segs.length - 1];
  const maxLine = lastSeg ? lastSeg.start_line + lastSeg.lines.length : 1;
  const gutter = `calc(${String(maxLine).length}ch + 1.25rem)`;
  const items: React.ReactNode[] = [];
  const order = [
    ...current.segs.map((s) => ({ type: "seg" as const, start: s.start, seg: s })),
    ...gaps.map((g) => ({ type: "gap" as const, start: g.start, gap: g })),
  ].sort((a, b) => a.start - b.start);

  for (const it of order) {
    if (it.type === "seg") {
      items.push(
        <SegmentView
          key={`s${it.seg.start}`}
          seg={it.seg}
          target={target}
          onLineClick={onLineClick}
          cm={cm}
          last={it.seg.end >= current.size}
        />,
      );
    } else {
      items.push(
        <GapControls
          key={`g${it.gap.start}`}
          gap={it.gap}
          size={current.size}
          changes={gapLines.get(it.gap.start)?.anchors ?? []}
          loadingTarget={target !== null && !targetLoaded}
          busy={busy}
          loadRange={loadRange}
          loadChangeAt={loadChangeAt}
        />,
      );
    }
  }

  return (
    <div className="flex flex-col">
      <div className="no-print sticky top-[var(--header-h,3.5rem)] z-10 flex items-center gap-2 border-b bg-background/95 px-4 py-1.5 text-xs text-muted-foreground backdrop-blur">
        <span>
          {gaps.length === 0
            ? `Whole file loaded (${formatBytes(current.size)})`
            : `Showing ${formatBytes(loadedBytes)} of ${formatBytes(current.size)}`}
        </span>
        {gaps.length > 0 ? <Badge variant="secondary">large file</Badge> : null}
        <div className="ml-auto">
          <Button
            size="sm"
            variant={wrap ? "secondary" : "ghost"}
            onClick={() => setWrap((w) => !w)}
            aria-pressed={wrap}
          >
            <WrapTextIcon /> Wrap
          </Button>
        </div>
      </div>
      <div
        ref={linesRef}
        className={cn(
          "text-lines overflow-x-auto bg-code font-mono text-[13px] leading-[1.55]",
          wrap ? "[&_.text-line-body]:whitespace-pre-wrap [&_.text-line-body]:break-all" : "[&_.text-line-body]:whitespace-pre",
          cm && !full && "code-marks-bars",
        )}
      >
        <div
          className={cn(!wrap && "w-max min-w-full")}
          style={{ ["--gutter" as string]: gutter }}
        >
          <OpenRunsCtx.Provider value={openCtx}>{items}</OpenRunsCtx.Provider>
        </div>
      </div>
    </div>
  );
}
