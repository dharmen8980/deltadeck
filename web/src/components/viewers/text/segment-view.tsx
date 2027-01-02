"use client";

import { Fragment, memo } from "react";
import { cn } from "@/lib/utils";
import { CHANGE_UI } from "@/lib/diff/code-marks-dom";
import type { Seg } from "@/lib/markdown/text-segments";
import { RemovedLines, type SegMarks } from "./removed-lines";

/** One loaded segment: a numbered row per line (`#L<n>`), with the removals between them. */
export const SegmentView = memo(function SegmentView({
  seg,
  target,
  onLineClick,
  cm,
  last,
}: {
  seg: Seg;
  target: number | null;
  onLineClick: (n: number) => void;
  cm: SegMarks | null;
  /** the segment ends the file (a removal at the end goes after it) */
  last: boolean;
}) {
  const endRun = last ? cm?.removedAt.get(null) : undefined;
  return (
    <div className="py-1">
      {seg.lines.map((line, i) => {
        const n = seg.start_line + i;
        const kind = cm?.marks.kinds.get(n);
        const run = cm?.removedAt.get(n);
        return (
          <Fragment key={n}>
            {cm && run !== undefined ? <RemovedLines run={cm.marks.removed[run]} index={run} cm={cm} /> : null}
            <div
              id={`L${n}`}
              data-change={kind}
              data-change-hunk={cm?.anchors.has(n) ? "" : undefined}
              className={cn(
                "text-line flex hover:bg-muted/50",
                n === target && "is-target bg-yellow-200/60 dark:bg-yellow-500/25",
              )}
            >
              <span
                className="text-line-no sticky left-0 min-w-[var(--gutter)] shrink-0 cursor-pointer select-none bg-code pr-3 pl-2 text-right text-muted-foreground/70 hover:text-foreground"
                onClick={() => onLineClick(n)}
              >
                {n}
              </span>
              <span className="text-line-body pr-4">
                {kind ? <span className={cn(CHANGE_UI, "sr-only select-none")}>{kind} line: </span> : null}
                {line || " "}
              </span>
            </div>
          </Fragment>
        );
      })}
      {cm && endRun !== undefined ? <RemovedLines run={cm.marks.removed[endRun]} index={endRun} cm={cm} /> : null}
    </div>
  );
});
