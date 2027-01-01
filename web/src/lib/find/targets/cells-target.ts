// The search target of a table (CSV, a sheet): its cells in display order, searched as one text
// (cells.ts); the current match's cell is marked and scrolled to, rendering its row if needed.

import { CELLS_REFRESH_DEBOUNCE_MS } from "../constants.ts";
import { cellMatches, cellsText, type CellMatch, type CellsText } from "../cells.ts";
import { clearFindHighlights, scrollRangeIntoView, setFindHighlights } from "../dom.ts";
import type { CellsSource, FindQuery } from "../registry.ts";
import { runFind } from "../run.ts";
import { groupedRanges, indexAtMark, NONE, observe, status, type FindMark, type FindStatus, type FindTarget } from "./shared.ts";

export class CellsTarget implements FindTarget {
  private model: { key: string; ct: CellsText } | null = null;
  private seq = 0;
  private offsets: number[] = [];
  private matches: CellMatch[] = [];
  private ranges: (Range | null)[] | null = null;
  private currentCell: HTMLElement | null = null;
  private current = -1;

  constructor(private src: CellsSource) {}

  async search(q: FindQuery): Promise<FindStatus> {
    const my = ++this.seq;
    const key = this.src.key();
    if (this.model?.key !== key) {
      const { rows, width } = this.src.rows();
      this.model = { key, ct: cellsText(rows, width) };
    }
    const m = this.model;
    const r = await runFind(`cells:${key}`, m.ct.text, q.query, q.options);
    if (my !== this.seq || this.model !== m) return { ...NONE, stale: true };
    this.offsets = r.starts;
    this.matches = cellMatches(m.ct, r);
    this.ranges = null;
    return status(r);
  }

  private all(): (Range | null)[] {
    if (this.ranges) return this.ranges;
    const root = this.src.root();
    if (!root || !this.matches.length) return (this.ranges = new Array(this.matches.length).fill(null));
    const cellEl = this.src.cells(root);
    return (this.ranges = groupedRanges(this.matches, (a, b) => a.row === b.row && a.col === b.col, (m) => cellEl(m.row, m.col)));
  }

  private markCell(el: HTMLElement | null) {
    if (this.currentCell === el) return;
    this.currentCell?.removeAttribute("data-find-current");
    this.currentCell = el;
    el?.setAttribute("data-find-current", "");
  }

  show(index: number, scroll: boolean) {
    this.current = index;
    const m = this.matches[index];
    const root = this.src.root();
    let cell = m && root ? this.src.cells(root)(m.row, m.col) : null;
    if (scroll && m && root && !cell && this.src.reveal) {
      // a row the windowed table does not render: render it, then its ranges are new
      this.src.reveal(m.row);
      this.ranges = null;
      cell = this.src.cells(root)(m.row, m.col);
    }
    const all = this.all();
    const cur = all[index] ?? null;
    this.markCell(cell);
    setFindHighlights(all, cur);
    if (!scroll || !cell) return;
    cell.scrollIntoView({ block: "center", inline: "nearest" });
    if (cur) scrollRangeIntoView(cur);
  }

  firstVisible() {
    const root = this.src.root();
    const row = root ? this.src.rowAtTop(root) : null;
    if (row === null) return 0;
    const i = this.matches.findIndex((m) => m.row >= row);
    return i < 0 ? 0 : i;
  }

  posOf(index: number): FindMark {
    return { pos: this.offsets[index] ?? 0, text: this.model?.ct.text ?? "" };
  }

  indexAt(mark: FindMark) {
    return indexAtMark(this.offsets, mark, this.model?.ct.text ?? "");
  }

  clear() {
    this.seq++;
    this.current = -1;
    this.markCell(null);
    clearFindHighlights();
  }

  watch(onChange: () => void) {
    const root = this.src.root();
    if (!root) return () => {};
    let raf = 0;
    const stop = observe(
      root,
      () => {
        if (this.src.key() !== this.model?.key) {
          onChange();
          return;
        }
        this.ranges = null;
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(() => {
          if (this.current >= 0) this.show(this.current, false);
        });
      },
      CELLS_REFRESH_DEBOUNCE_MS,
    );
    return () => {
      cancelAnimationFrame(raf);
      stop();
    };
  }
}
