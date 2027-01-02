"use client";

import { useEffect, useMemo, useRef, type RefObject } from "react";
import { flushSync } from "react-dom";
import { useFindId, useFindSource } from "@/components/find/use-find-source";
import { lineAtViewportTop, topInset } from "@/lib/find/skip";
import { columnLabel, OVERSCAN } from "@/lib/layout/table-layout";
import { rangeAround, type RowRange } from "@/lib/layout/virtual-rows";

/** A display row of the table (what the table library hands out, sorted). */
export interface DisplayRow {
  original: string[];
}

/**
 * Find in the preview table (components/find/): every cell in display order, from the data (only
 * the rows in view are rendered; `reveal` renders a match's), header first; a new order (sorting)
 * or data is a new text. Returns the header labels.
 */
export function useTableFind(
  ref: RefObject<HTMLDivElement | null>,
  header: string[],
  width: number,
  display: DisplayRow[],
  sync: RefObject<{ rowHeight: number; count: number }>,
  setIfNew: (next: RowRange) => void,
): string[] {
  const findId = useFindId();
  const labels = useMemo(() => Array.from({ length: width }, (_, i) => columnLabel(header, i)), [header, width]);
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
  return labels;
}
