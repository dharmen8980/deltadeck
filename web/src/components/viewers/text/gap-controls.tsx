"use client";

import { ArrowDownIcon, ArrowUpIcon, Loader2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatBytes, pluralSuffix } from "@/lib/files/format";
import { MAX_CHUNK, type Gap } from "@/lib/markdown/text-segments";
import { CHUNK, GAP_TITLE_LINES } from "./constants";

/**
 * The bar standing in for the bytes not loaded between two segments: load the part below, above,
 * all of it, or the first change in it (`changes`: the changed lines in it, a stop for n / p).
 */
export function GapControls({
  gap: g,
  size,
  changes: inGap,
  loadingTarget,
  busy,
  loadRange,
  loadChangeAt,
}: {
  gap: Gap;
  /** the file's size */
  size: number;
  changes: number[];
  /** a `#L` target in an unloaded part is being fetched */
  loadingTarget: boolean;
  /** the key of the button whose request runs, if any */
  busy: string | null;
  loadRange: (key: string, start: number, end: number) => void;
  loadChangeAt: (key: string, line: number) => void;
}) {
  const gapSize = g.end - g.start;
  const k = `g${g.start}`;
  // Requests start one byte early so the server's "snap forward past the
  // next newline" lands exactly on the gap start.
  const fromStart = Math.max(0, g.start - 1);
  return (
    <div
      data-change-hunk={inGap.length ? "" : undefined}
      className="text-gap no-print sticky left-0 my-2 flex flex-wrap items-center gap-2 border-y border-dashed bg-muted/40 px-3 py-2 font-sans text-xs text-muted-foreground"
    >
      <span>
        {formatBytes(gapSize)} not loaded
        {loadingTarget ? " (loading target line...)" : ""}
      </span>
      {inGap.length ? (
        <Button
          size="sm"
          variant="outline"
          className="border-amber-500/50"
          disabled={busy !== null}
          onClick={() => loadChangeAt(`${k}-change`, inGap[0])}
          title={`Changed since your last visit: line${pluralSuffix(inGap.length)} ${inGap.slice(0, GAP_TITLE_LINES).join(", ")}${inGap.length > GAP_TITLE_LINES ? ", …" : ""}`}
        >
          {busy === `${k}-change` ? <Loader2Icon className="animate-spin" /> : <span className="size-1.5 rounded-full bg-amber-500" aria-hidden />}
          {inGap.length === 1 ? "1 change" : `${inGap.length.toLocaleString()} changes`} in these lines: load
        </Button>
      ) : null}
      {g.start > 0 ? (
        <Button
          size="sm"
          variant="outline"
          disabled={busy !== null}
          onClick={() => loadRange(`${k}-down`, fromStart, Math.min(g.end, g.start + CHUNK))}
        >
          {busy === `${k}-down` ? <Loader2Icon className="animate-spin" /> : <ArrowDownIcon />}
          {`Load ${formatBytes(CHUNK)} below`}
        </Button>
      ) : null}
      {g.end < size ? (
        <Button
          size="sm"
          variant="outline"
          disabled={busy !== null}
          onClick={() => loadRange(`${k}-up`, Math.max(fromStart, g.end - CHUNK - 1), g.end)}
        >
          {busy === `${k}-up` ? <Loader2Icon className="animate-spin" /> : <ArrowUpIcon />}
          {`Load ${formatBytes(CHUNK)} above`}
        </Button>
      ) : null}
      {gapSize <= MAX_CHUNK - 2 ? (
        <Button size="sm" variant="ghost" disabled={busy !== null} onClick={() => loadRange(`${k}-all`, fromStart, g.end + 1)}>
          Load all {formatBytes(gapSize)}
        </Button>
      ) : null}
    </div>
  );
}
