// The search target of rendered text (markdown, docx, diagrams, the JSON tree): the DOM flattened
// to one text (dom.ts), searched again when the content under the root changes.

import { DOM_REFRESH_DEBOUNCE_MS } from "../constants.ts";
import {
  clearFindHighlights,
  firstVisibleRange,
  flatRanges,
  flattenDom,
  revealNode,
  scrollRangeIntoView,
  setFindHighlights,
  type FlatText,
} from "../dom.ts";
import type { DomSource, FindQuery } from "../registry.ts";
import { runFind } from "../run.ts";
import { indexAtMark, NONE, observe, status, type FindMark, type FindStatus, type FindTarget } from "./shared.ts";

let uid = 0;

export class DomTarget implements FindTarget {
  private id = ++uid;
  private flat: FlatText | null = null;
  private flatRoot: HTMLElement | null = null;
  private version = 0;
  private stale = true;
  private seq = 0;
  private starts: number[] = [];
  private ends: number[] = [];
  private ranges: (Range | null)[] | null = null;

  constructor(private src: DomSource) {}

  async search(q: FindQuery): Promise<FindStatus> {
    const root = this.src.root();
    if (!root) return NONE;
    if (this.stale || !this.flat || root !== this.flatRoot) {
      this.flat = flattenDom(root, this.src.skip);
      this.flatRoot = root;
      this.stale = false;
      this.version++;
    }
    const my = ++this.seq;
    const r = await runFind(`dom:${this.id}:${this.version}`, this.flat.text, q.query, q.options);
    if (my !== this.seq) return { ...NONE, stale: true };
    this.starts = r.starts;
    this.ends = r.ends;
    this.ranges = null;
    const note = this.src.note && !r.error ? await this.src.note(q, r.starts.length) : undefined;
    if (my !== this.seq) return { ...NONE, stale: true };
    return status(r, note);
  }

  private all(): (Range | null)[] {
    if (!this.ranges) this.ranges = this.flat ? flatRanges(this.flat, this.starts, this.ends) : [];
    return this.ranges;
  }

  show(index: number, scroll: boolean) {
    const all = this.all();
    const cur = all[index] ?? null;
    // opening a <details> changes no text: the ranges stay valid
    if (cur && scroll) revealNode(cur.startContainer);
    setFindHighlights(all, cur);
    if (cur && scroll) scrollRangeIntoView(cur);
  }

  firstVisible() {
    return firstVisibleRange(this.all());
  }

  posOf(index: number): FindMark {
    return { pos: this.starts[index] ?? 0, text: this.flat?.text ?? "" };
  }

  indexAt(mark: FindMark) {
    return indexAtMark(this.starts, mark, this.flat?.text ?? "");
  }

  clear() {
    this.seq++;
    clearFindHighlights();
  }

  watch(onChange: () => void) {
    const root = this.src.root();
    if (!root) return () => {};
    return observe(
      root,
      () => {
        this.stale = true;
        onChange();
      },
      DOM_REFRESH_DEBOUNCE_MS,
    );
  }
}
