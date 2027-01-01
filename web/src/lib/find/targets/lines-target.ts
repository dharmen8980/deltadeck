// The search target of text shown one element per line (code, plain text, large files): the text
// itself is searched, and matches are painted on the lines that are rendered.

import { lowerBoundBy } from "../../util/binary-search.ts";
import { LINES_REFRESH_DEBOUNCE_MS } from "../constants.ts";
import { lineStarts, matchesToLines, type LineMatch } from "../core.ts";
import { clearFindHighlights, scrollRangeIntoView, scrollRectIntoView, setFindHighlights } from "../dom.ts";
import type { FindQuery, LinesSource } from "../registry.ts";
import { runFind } from "../run.ts";
import { groupedRanges, indexAtMark, NONE, observe, status, type FindMark, type FindStatus, type FindTarget } from "./shared.ts";

export class LinesTarget implements FindTarget {
  private model: { key: string; text: string; starts: number[]; note?: string } | null = null;
  private loading: { key: string; promise: Promise<void>; ctrl: AbortController } | null = null;
  private seq = 0;
  private offsets: number[] = [];
  private matches: LineMatch[] = [];
  private ranges: (Range | null)[] | null = null;
  private current = -1;
  /** a match to scroll to once its line is rendered */
  private pendingScroll = -1;

  constructor(private src: LinesSource) {}

  private async load(key: string) {
    if (this.model?.key === key) return;
    if (this.loading?.key !== key) {
      this.loading?.ctrl.abort();
      const ctrl = new AbortController();
      const promise = Promise.resolve(this.src.text(ctrl.signal)).then((t) => {
        if (ctrl.signal.aborted) return;
        this.model = { key, text: t.text, starts: lineStarts(t.text), note: t.note };
      });
      this.loading = { key, promise, ctrl };
    }
    const loading = this.loading;
    try {
      await loading.promise;
    } finally {
      // done (or failed: the next search tries again)
      if (this.loading === loading) this.loading = null;
    }
  }

  async search(q: FindQuery): Promise<FindStatus> {
    const my = ++this.seq;
    const key = this.src.key();
    try {
      await this.load(key);
    } catch (e) {
      if (my !== this.seq) return { ...NONE, stale: true };
      return { ...NONE, error: `Could not read the file: ${e instanceof Error ? e.message : String(e)}` };
    }
    if (my !== this.seq) return { ...NONE, stale: true };
    const m = this.model;
    if (!m || m.key !== key) return { ...NONE, stale: true };
    const r = await runFind(`lines:${key}`, m.text, q.query, q.options);
    if (my !== this.seq || this.model !== m) return { ...NONE, stale: true };
    this.offsets = r.starts;
    this.matches = matchesToLines(m.starts, r);
    this.ranges = null;
    return status(r, m.note);
  }

  private all(): (Range | null)[] {
    if (this.ranges) return this.ranges;
    const root = this.src.root();
    if (!root || !this.matches.length) return (this.ranges = new Array(this.matches.length).fill(null));
    const lineEl = this.src.lines(root);
    return (this.ranges = groupedRanges(this.matches, (a, b) => a.line === b.line, (m) => lineEl(m.line)));
  }

  show(index: number, scroll: boolean) {
    this.current = index;
    const all = this.all();
    const cur = all[index] ?? null;
    setFindHighlights(all, cur);
    if (!scroll || index < 0) return;
    if (cur) {
      this.pendingScroll = -1;
      scrollRangeIntoView(cur);
      return;
    }
    // not rendered: load its part of the file, then scroll (see watch)
    const m = this.matches[index];
    const root = this.src.root();
    if (!m || !root) return;
    const el = this.src.lines(root)(m.line);
    if (el) {
      scrollRectIntoView(() => el.getBoundingClientRect(), el);
      return;
    }
    this.pendingScroll = index;
    void this.src.ensureLine?.(m.line).catch(() => undefined);
  }

  firstVisible() {
    const root = this.src.root();
    const n = root ? this.src.lineAtTop(root) : null;
    if (n === null || !this.matches.length) return 0;
    const lo = lowerBoundBy(this.matches.length, (i) => this.matches[i].line < n);
    return lo < this.matches.length ? lo : 0;
  }

  posOf(index: number): FindMark {
    return { pos: this.offsets[index] ?? 0, text: this.model?.text ?? "" };
  }

  indexAt(mark: FindMark) {
    return indexAtMark(this.offsets, mark, this.model?.text ?? "");
  }

  clear() {
    this.seq++;
    this.pendingScroll = -1;
    this.current = -1;
    clearFindHighlights();
  }

  watch(onChange: () => void) {
    const root = this.src.root();
    if (!root) return () => {};
    // The lines were re-rendered (Shiki's HTML replacing the plain one, a chunk loaded, change
    // marks applied): paint again; a different text comes through the source's changed().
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
          if (this.current < 0) return;
          const pending = this.pendingScroll === this.current;
          this.show(this.current, pending);
        });
      },
      LINES_REFRESH_DEBOUNCE_MS,
    );
    return () => {
      cancelAnimationFrame(raf);
      stop();
    };
  }
}
