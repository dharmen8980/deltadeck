"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ClipboardEvent, type MouseEvent } from "react";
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
import { useFindId, useFindSource } from "@/components/find/use-find-source";
import { lineAtViewportTop, topInset } from "@/lib/find/skip";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toTsv } from "@/lib/util/tsv";
import { cn } from "@/lib/utils";
import { rangeAround, sampleRows, spacerHeights, visibleRange, type RowRange } from "@/lib/layout/virtual-rows";

type Row = string[];

const features = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: { alphanumeric: sortFn_alphanumeric },
});
const helper = createColumnHelper<typeof features, Row>();

/** Rows rendered above and below the viewport. */
const OVERSCAN = 20;
/** Row height until a row is measured: 13px text, one line, `p-2`. */
const ROW_HEIGHT = 37;
/** Widest a column gets (cells clip to one line with an ellipsis). */
const MAX_COL = 512;
const MIN_COL = 40;
/** A cell's horizontal padding (`p-2`) and border; a header's sort icon and its gap. */
const CELL_PAD = 17;
const SORT_ICON = 18;

/**
 * Column widths from the text of the header and a sample of rows (in the cells' own font), so they
 * stay put while rows scroll in and out of the window. The first is the row-number column's.
 */
function columnWidths(el: HTMLElement, header: string[], rows: Row[], width: number, lastRow: number): number[] | null {
  const ctx = document.createElement("canvas").getContext("2d");
  if (!ctx) return null;
  const cs = getComputedStyle(el);
  const font = `${cs.fontSize} ${cs.fontFamily}`;
  const measure = (text: string) => (text ? ctx.measureText(text).width : 0);
  ctx.font = `500 ${font}`;
  const out = Array.from({ length: width }, (_, i) => measure(header[i] || `Column ${i + 1}`) + SORT_ICON);
  ctx.font = font;
  for (const r of sampleRows(rows.length)) {
    const row = rows[r];
    for (let i = 0; i < width; i++) {
      const v = row[i];
      // past the cap the exact width does not matter
      if (v && out[i] < MAX_COL) out[i] = Math.max(out[i], measure(v.length > 120 ? v.slice(0, 120) : v));
    }
  }
  const num = measure(lastRow.toLocaleString());
  return [num, ...out].map((w) => Math.min(MAX_COL, Math.max(MIN_COL, Math.ceil(w + CELL_PAD))));
}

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
  const width = Math.max(header.length, ...rows.slice(0, 200).map((r) => r.length));
  const columns = useMemo(
    () =>
      helper.columns(
        Array.from({ length: width }, (_, i) =>
          helper.accessor((row: Row) => row[i] ?? "", {
            id: `c${i}`,
            header: header[i] || `Column ${i + 1}`,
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
  const [range, setRange] = useState<RowRange>(() => visibleRange(0, 1000, ROW_HEIGHT, display.length, OVERSCAN));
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
    if (h !== null && Math.abs(h - rowHeight) > 0.5) setRowHeight(h);
  }, [range, rowHeight, measuredHeight]);
  // a row (display index) to bring into view once it renders and the spacers are measured
  const pending = useRef<number | null>(null);
  useLayoutEffect(() => {
    const i = pending.current;
    const body = bodyRef.current;
    if (i === null || !body) return;
    const h = measuredHeight();
    if (h !== null && Math.abs(h - rowHeight) > 0.5) return;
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
  const findId = useFindId();
  const labels = useMemo(() => Array.from({ length: width }, (_, i) => header[i] || `Column ${i + 1}`), [header, width]);
  const findData = useRef({ display, labels, version: 0 });
  const findChanged = useFindSource(
    () => ({
      kind: "cells",
      root: () => ref.current,
      key: () => `${findId}:${findData.current.version}`,
      rows: () => {
        const d = findData.current;
        return { rows: [d.labels, ...d.display.map((r) => r.original)], width };
      },
      cells: (root) => {
        // indexed once: a selector per matched cell is a full-table scan each
        const trs = root.querySelectorAll<HTMLElement>("tbody tr[data-row]");
        const first = trs.length ? Number(trs[0].dataset.row) : 1;
        let ths: NodeListOf<HTMLElement> | null = null;
        return (row, col) => {
          if (row === 0) {
            ths ??= root.querySelectorAll<HTMLElement>("thead th[data-col]");
            return ths[col]?.querySelector<HTMLElement>("[data-find-text]") ?? null;
          }
          const tr = trs[row - first];
          // the first cell is the row number
          return tr?.dataset.row === String(row) ? ((tr.children[col + 1] as HTMLElement | undefined) ?? null) : null;
        };
      },
      rowAtTop: (root) => {
        const el = lineAtViewportTop(root, "tbody tr[data-row]") as HTMLElement | null;
        const row = el ? Number(el.dataset.row) : null;
        // at the top of the table with its header in view: the header (row 0) comes first
        if (row === 1 || row === null) {
          const hr = root.querySelector("thead")?.getBoundingClientRect();
          if (hr && hr.bottom > topInset(false) && hr.top < window.innerHeight) return 0;
        }
        return row;
      },
      reveal: (row) => {
        const { rowHeight: h, count: n } = sync.current;
        if (row >= 1) flushSync(() => setIfNew(rangeAround(row - 1, window.innerHeight, h, n, OVERSCAN)));
      },
    }),
    [findId, width, setIfNew],
  );
  useEffect(() => {
    const d = findData.current;
    if (d.display === display && d.labels === labels) return;
    findData.current = { display, labels, version: d.version + 1 };
    findChanged();
  }, [display, labels, findChanged]);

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

  // Copying: only a window of rows is in the DOM, so Cmd/Ctrl+A in the table selects all of it
  // (`all`) and a selection reaching past the rendered rows (an end in a spacer, or one whose row
  // was unmounted and moved to the body) copies the whole page, in display order, as TSV.
  const [all, setAll] = useState(false);
  const topSpacer = useRef<HTMLTableRowElement>(null);
  const bottomSpacer = useRef<HTMLTableRowElement>(null);
  useEffect(() => {
    const clear = () => setAll(false);
    const onKey = (e: KeyboardEvent) => {
      const root = ref.current;
      if (!root || e.defaultPrevented) return;
      if (e.key === "Escape") {
        if (all) {
          document.getSelection()?.removeAllRanges();
          clear();
        }
        return;
      }
      if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey || e.key.toLowerCase() !== "a") return;
      const active = document.activeElement;
      // typing somewhere (the find bar) selects its own text
      if (active instanceof HTMLElement && (active.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName))) return;
      const anchor = document.getSelection()?.anchorNode;
      if (!(active && active !== document.body && root.contains(active)) && !(anchor && root.contains(anchor))) return;
      e.preventDefault();
      // the native selection is the cue; rows rendered later fall inside it too
      document.getSelection()?.selectAllChildren(root);
      setAll(true);
    };
    // a click, or the selection changed to anything but the whole table
    const onSelection = () => {
      const sel = document.getSelection();
      if (!sel || sel.isCollapsed || sel.anchorNode !== ref.current) clear();
    };
    document.addEventListener("keydown", onKey);
    if (all) {
      document.addEventListener("mousedown", clear);
      document.addEventListener("selectionchange", onSelection);
    }
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", clear);
      document.removeEventListener("selectionchange", onSelection);
    };
  }, [all]);
  const onCopy = (e: ClipboardEvent<HTMLDivElement>) => {
    const sel = document.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    let full = all;
    if (!full && !sel.isCollapsed) {
      const r = sel.getRangeAt(0);
      const body = bodyRef.current;
      full =
        (body !== null && (sel.anchorNode === body || sel.focusNode === body)) ||
        [topSpacer.current, bottomSpacer.current].some((s) => s !== null && r.intersectsNode(s));
    }
    if (!full) return;
    e.clipboardData.setData("text/plain", toTsv(labels, display.map((row) => row.original), width));
    e.preventDefault();
  };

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
