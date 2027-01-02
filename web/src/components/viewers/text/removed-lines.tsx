"use client";

import { createContext, useContext } from "react";
import { cn } from "@/lib/utils";
import { CHANGE_UI } from "@/lib/diff/code-marks-dom";
import { removedLabel, type LineMarks, type RemovedRun } from "@/lib/diff/line-marks";

/** The changes since the last view, as the segments draw them. */
export interface SegMarks {
  marks: LineMarks;
  /** by beforeLine (null: at the end), with the run's index */
  removedAt: Map<number | null, number>;
  anchors: Set<number>;
  /** tints and openable removals (otherwise gutter bars and removal ticks only) */
  full: boolean;
}

/** The opened removals (a context, so opening one re-renders its marker only, not every line). */
export const OpenRunsCtx = createContext<{ open: ReadonlySet<number>; onToggle: (run: number) => void }>({
  open: new Set(),
  onToggle: () => {},
});

/** A removal between two lines: zero-height until opened, like the highlighted code view's (lib/diff/code-marks-dom.ts). */
export function RemovedLines({ run, index, cm }: { run: RemovedRun; index: number; cm: SegMarks }) {
  const { open: opened, onToggle } = useContext(OpenRunsCtx);
  const label = removedLabel(run);
  const open = cm.full && opened.has(index);
  const atEnd = run.beforeLine === null;
  return (
    <div
      className={cn(CHANGE_UI, "code-removed", atEnd && "code-removed-end", open && "is-open")}
      data-change-hunk={atEnd ? "" : undefined}
      data-removed-before={atEnd ? "end" : run.beforeLine}
      title={cm.full ? undefined : label}
    >
      {cm.full ? (
        <button
          type="button"
          className="code-removed-toggle"
          aria-expanded={open}
          aria-label={`${label}. ${open ? "Hide" : "Show"} them`}
          title={`${label}: click to ${open ? "hide" : "show"} them`}
          onClick={() => onToggle(index)}
        >
          −{run.count.toLocaleString()}
        </button>
      ) : (
        <span className="sr-only">{label}</span>
      )}
      {open ? (
        <div className="code-removed-lines" role="group" aria-label={`${label} (not in the current version)`}>
          {run.lines.map((t, i) => (
            <div key={i} className="code-removed-line" data-old-line={run.oldStart + i}>
              {t || " "}
            </div>
          ))}
          {run.count > run.lines.length ? (
            <div className="code-removed-more">
              … {(run.count - run.lines.length).toLocaleString()} more (Show changes has them all)
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
