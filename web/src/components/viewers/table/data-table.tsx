"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import { flushSync } from "react-dom";
import {
  createColumnHelper,
  createSortedRowModel,
  rowSortingFeature,
  sortFn_alphanumeric,
  tableFeatures,
  useTable,
} from "@tanstack/react-table";
import { ArrowDownIcon, ArrowUpDownIcon, ArrowUpIcon } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useTableCopy } from "@/hooks/viewers/use-table-copy";
import { useTableFind } from "@/hooks/viewers/use-table-find";
import { topInset } from "@/lib/find/skip";
import { cn } from "@/lib/utils";
import {
  columnLabel,
  columnWidths,
  INITIAL_VIEW_PX,
  OVERSCAN,
  ROW_HEIGHT,
  ROW_HEIGHT_TOLERANCE_PX,
  WIDTH_SAMPLE_ROWS,
} from "@/lib/layout/table-layout";
import { rangeAround, spacerHeights, visibleRange, type RowRange } from "@/lib/layout/virtual-rows";

type Row = string[];

const features = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: { alphanumeric: sortFn_alphanumeric },
});
const helper = createColumnHelper<typeof features, Row>();

/** Full text on hover, set lazily and only for a cell its column clips. */
function titleClipped(e: MouseEvent<HTMLElement>) {
  const td = (e.target as Element).closest<HTMLElement>("td[data-col]");
  if (!td) return;
  if (td.scrollWidth > td.clientWidth) td.title = td.textContent ?? "";
  else td.removeAttribute("title");
}

/**
 * Sortable table of string cells (CSV / xlsx preview): one page of rows, the first being data row
 * `rowOffset` + 1 (the row numbers shown are absolute). `highlightRow` (1-based) is scrolled to,
 * again whenever `scrollKey` changes. Only the rows in view are rendered (all of them to print).
 */
export function DataTable({
  header,
  rows,
  rowOffset = 0,
  highlightRow = null,
  scrollKey = 0,
}: {
  header: string[];
  rows: Row[];
  rowOffset?: number;
  highlightRow?: number | null;
  scrollKey?: number;
}) {
  const width = Math.max(header.length, ...rows.slice(0, WIDTH_SAMPLE_ROWS).map((r) => r.length));
  const columns = useMemo(
    () =>
      helper.columns(
        Array.from({ length: width }, (_, i) =>
          helper.accessor((row: Row) => row[i] ?? "", {
            id: `c${i}`,
            header: columnLabel(header, i),
            sortFn: "alphanumeric",
          }),
        ),
      ),
    [header, width],
  );
  const table = useTable({ features, columns, data: rows });
  const display = table.getRowModel().rows;

  // The window of rows: from where the body sits in the viewport (the page scrolls, not the table).
  const bodyRef = useRef<HTMLTableSectionElement>(null);
  const [rowHeight, setRowHeight] = useState(ROW_HEIGHT);
  const [range, setRange] = useState<RowRange>(() => visibleRange(0, INITIAL_VIEW_PX, ROW_HEIGHT, display.length, OVERSCAN));
  const [printing, setPrinting] = useState(false);
  const count = display.length;
  const sync = useRef({ rowHeight, count, range });
  // first of the effects: the ones below and the event handlers read the latest
  useLayoutEffect(() => {
    sync.current = { rowHeight, count, range };
  });
  const setIfNew = useCallback((next: RowRange) => setRange((r) => (r.start === next.start && r.end === next.end ? r : next)), []);
  // `flush`: rendered before the next paint (a big jump would otherwise show a frame of blank spacer)
  const update = useCallback(
    (flush = false) => {
      const body = bodyRef.current;
      if (!body) return;
      const { rowHeight: h, count: n, range: cur } = sync.current;
      const next = visibleRange(-body.getBoundingClientRect().top, window.innerHeight, h, n, OVERSCAN);
      if (next.start === cur.start && next.end === cur.end) return;
      if (flush) flushSync(() => setIfNew(next));
      else setIfNew(next);
    },
    [setIfNew],
  );
  useLayoutEffect(() => update(), [update, rowHeight, count]);
  useEffect(() => {
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => update(true));
    };
    // capture: whatever scrolls (the page, a panel holding it)
    window.addEventListener("scroll", onScroll, { capture: true, passive: true });
    window.addEventListener("resize", onScroll);
    // printing renders every row, then the window again
    const before = () => flushSync(() => setPrinting(true));
    const after = () => setPrinting(false);
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", after);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll, { capture: true });
      window.removeEventListener("resize", onScroll);
      window.removeEventListener("beforeprint", before);
      window.removeEventListener("afterprint", after);
    };
  }, [update]);
  // the row height, once rows render (rows are one line each: every cell clips)
  const measuredHeight = useCallback(() => {
    const trs = bodyRef.current?.querySelectorAll<HTMLElement>("tr[data-row]");
    if (!trs || trs.length < 2) return null;
    const h = trs[1].getBoundingClientRect().top - trs[0].getBoundingClientRect().top;
    return h > 0 ? h : null;
  }, []);
  useLayoutEffect(() => {
    const h = measuredHeight();
    // a measurement of the DOM, before paint
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (h !== null && Math.abs(h - rowHeight) > ROW_HEIGHT_TOLERANCE_PX) setRowHeight(h);
  }, [range, rowHeight, measuredHeight]);
  // a row (display index) to bring into view once it renders and the spacers are measured
  const pending = useRef<number | null>(null);
  useLayoutEffect(() => {
    const i = pending.current;
    const body = bodyRef.current;
    if (i === null || !body) return;
    const h = measuredHeight();
    if (h !== null && Math.abs(h - rowHeight) > ROW_HEIGHT_TOLERANCE_PX) return;
    const tr = body.querySelector(`tr[data-row="${i + 1}"]`);
    pending.current = null;
    tr?.scrollIntoView({ block: "center" });
  });
  const shown = printing ? { start: 0, end: count } : { start: Math.min(range.start, count), end: Math.min(range.end, count) };
  const spacer = spacerHeights(shown, rowHeight, count);

  // Stable column widths (table-layout: fixed), measured before the first paint of each page.
  const ref = useRef<HTMLDivElement>(null);
  const [widths, setWidths] = useState<number[] | null>(null);
  const lastRow = rowOffset + rows.length;
  useLayoutEffect(() => {
    const el = ref.current?.querySelector("table");
    if (el) setWidths(columnWidths(el, header, rows, width, lastRow));
  }, [header, rows, width, lastRow]);

  // Find in the file (components/find/): every cell in display order, from the data (only the
  // rows in view are rendered; `reveal` renders a match's), header first; a new order (sorting)
  // or data is a new text.
  const labels = useTableFind(ref, header, width, display, sync, setIfNew);

  // a new page: its target row in view (rendered or not), else the table's top (when scrolled past it)
  const shownOffset = useRef(rowOffset);
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const index = highlightRow === null ? -1 : display.findIndex((r) => rowOffset + r.index + 1 === highlightRow);
    if (index >= 0) {
      // rendered (a new range, so this always renders), then scrolled to above
      const { rowHeight: h, count: n } = sync.current;
      pending.current = index;
      setRange(rangeAround(index, window.innerHeight, h, n, OVERSCAN));
    } else if (shownOffset.current !== rowOffset && root.getBoundingClientRect().top < topInset(false)) {
      root.scrollIntoView({ block: "start" });
    }
    shownOffset.current = rowOffset;
    // scrollKey: a repeated "Go to row" scrolls again; not on sorting (`display`)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rowOffset, highlightRow, scrollKey]);


  const { onCopy, topSpacer, bottomSpacer } = useTableCopy(ref, bodyRef, labels, display, width);

  return (
    <div ref={ref} onCopy={onCopy} className="scroll-mt-20 overflow-auto rounded-lg border">
      {/* Only a window of rows is mounted: aria-rowcount/aria-rowindex give
          screen readers the page's real row count and positions. */}
      <Table className={cn("text-[13px]", widths && "table-fixed")} aria-rowcount={display.length + 1}>
        {widths ? (
          <colgroup>
            {widths.map((w, i) => (
              <col key={i} style={{ width: w }} />
            ))}
          </colgroup>
        ) : null}
        <TableHeader className="sticky top-0 z-[1] bg-muted">
          {table.getHeaderGroups().map((group) => (
            <TableRow key={group.id} aria-rowindex={1}>
              <TableHead className="text-right text-muted-foreground">#</TableHead>
              {group.headers.map((h, col) => {
                const sorted = h.column.getIsSorted();
                return (
                  <TableHead key={h.id} className="truncate" data-col={col}>
                    <button
                      type="button"
                      className="inline-flex items-center gap-1 font-medium hover:text-foreground"
                      onClick={h.column.getToggleSortingHandler()}
                    >
                      <span data-find-text>
                        <table.FlexRender header={h} />
                      </span>
                      {sorted === "asc" ? (
                        <ArrowUpIcon className="size-3.5" />
                      ) : sorted === "desc" ? (
                        <ArrowDownIcon className="size-3.5" />
                      ) : (
                        <ArrowUpDownIcon className="size-3.5 opacity-40" />
                      )}
                    </button>
                  </TableHead>
                );
              })}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody ref={bodyRef} onMouseOver={titleClipped}>
          {spacer.top > 0 ? (
            <tr ref={topSpacer} aria-hidden style={{ height: spacer.top }}>
              <td colSpan={width + 1} className="p-0" />
            </tr>
          ) : null}
          {display.slice(shown.start, shown.end).map((row, i) => (
            <TableRow
              key={row.id}
              data-row={shown.start + i + 1}
              aria-rowindex={shown.start + i + 2}
              data-abs-row={rowOffset + row.index + 1}
              className={cn(highlightRow === rowOffset + row.index + 1 && "bg-primary/10 hover:bg-primary/15")}
            >
              <TableCell className="text-right text-muted-foreground tabular-nums">{(rowOffset + row.index + 1).toLocaleString()}</TableCell>
              {row.getAllCells().map((cell, col) => (
                <TableCell key={cell.id} data-col={col} className="max-w-[32rem] truncate align-top">
                  <table.FlexRender cell={cell} />
                </TableCell>
              ))}
            </TableRow>
          ))}
          {spacer.bottom > 0 ? (
            <tr ref={bottomSpacer} aria-hidden style={{ height: spacer.bottom }}>
              <td colSpan={width + 1} className="p-0" />
            </tr>
          ) : null}
        </TableBody>
      </Table>
    </div>
  );
}
