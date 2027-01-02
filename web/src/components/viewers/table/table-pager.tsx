"use client";

import { useId, useState, type FormEvent, type ReactNode } from "react";
import { ChevronLeftIcon, ChevronRightIcon, ChevronsLeftIcon, ChevronsRightIcon, LoaderCircleIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { errorMessage } from "@/lib/api";
import { clampRow, offsetForRow, pagerLabel, pagerState, type TablePage } from "@/lib/layout/table-pager";

/** Pages of a CSV / xlsx preview: "Rows 5,001–10,000 of 48,213", first/prev/next/last, go to row. */
export function TablePager({
  page,
  loading,
  error,
  go,
}: {
  page: TablePage;
  loading: boolean;
  error: unknown;
  go: (offset: number, target?: number | null) => void;
}) {
  const s = pagerState(page);
  const [row, setRow] = useState("");
  const inputId = useId();
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const n = Math.floor(Number(row));
    if (!row.trim() || !Number.isFinite(n) || n < 1) return;
    const target = clampRow(n, page);
    go(offsetForRow(target, page), target);
  };
  const nav = (label: string, to: number | null, icon: ReactNode) => (
    <Button
      type="button"
      size="icon-sm"
      variant="outline"
      aria-label={label}
      title={label}
      disabled={to === null || loading}
      onClick={() => to !== null && go(to)}
    >
      {icon}
    </Button>
  );
  return (
    <nav aria-label="Table pages" className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
      <span aria-live="polite" className="tabular-nums">
        {pagerLabel(page)}
      </span>
      {loading ? <LoaderCircleIcon className="size-3.5 animate-spin" aria-label="Loading" /> : null}
      {error ? <span className="text-destructive">{errorMessage(error)}</span> : null}
      {s.paged ? (
        <div className="ml-auto flex flex-wrap items-center gap-1">
          {nav("First page", s.first, <ChevronsLeftIcon />)}
          {nav("Previous page", s.prev, <ChevronLeftIcon />)}
          {nav("Next page", s.next, <ChevronRightIcon />)}
          {page.estimated ? null : nav("Last page", s.last, <ChevronsRightIcon />)}
          <form onSubmit={submit} className="ml-1 flex items-center gap-1">
            <label htmlFor={inputId} className="sr-only">
              Go to row
            </label>
            <Input
              id={inputId}
              type="number"
              inputMode="numeric"
              min={1}
              value={row}
              onChange={(e) => setRow(e.target.value)}
              placeholder="Go to row"
              className="h-7 w-28 tabular-nums"
            />
            <Button type="submit" size="sm" variant="outline" disabled={loading || !row.trim()}>
              Go
            </Button>
          </form>
        </div>
      ) : null}
    </nav>
  );
}
