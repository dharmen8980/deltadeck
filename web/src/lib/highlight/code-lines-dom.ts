// The lines of a CodeLines view outside React (components/viewers/code/code-lines.tsx): filling and
// emptying line elements, and the selected text from the source. No "@/" imports.

import { CHANGE_UI } from "../diff/code-marks-dom.ts";
import { lowerBound, sliceLines } from "./code-window.ts";

/**
 * The lines of one text, outside React: an element per line (with its `#L<n>` id, so anchors,
 * change marks and the review basket find any line), but only the lines near the screen hold
 * their text and tokens (a large file's every token in the DOM costs ~100 MB). Lines are one
 * line high with or without their text, so filling and emptying them moves nothing.
 */
export interface LineView {
  lines: readonly string[];
  els: HTMLElement[];
  pre: HTMLElement;
  /** each line's highlighted inner HTML, once Shiki has done its chunk */
  html: (string | undefined)[];
  /** the lines (0-based) that have their text */
  filled: Set<number>;
  /** a line find asked for, kept filled until it asks for another */
  pinned: Set<number>;
  /** every line filled: wrap mode (lines of any height) and printing */
  all: boolean;
}

const isChangeUi = (n: Node | null): n is HTMLElement => n instanceof HTMLElement && n.classList.contains(CHANGE_UI);

/** Gives line i its text (keeping the change marks' screen-reader label in front). */
export function fillLine(v: LineView, i: number) {
  const el = v.els[i];
  const label = isChangeUi(el.firstChild) ? el.firstChild : null;
  const html = v.html[i];
  if (html !== undefined) el.innerHTML = html;
  else el.textContent = v.lines[i].endsWith("\r") ? v.lines[i].slice(0, -1) : v.lines[i];
  if (label) el.prepend(label);
  el.dataset.filled = "";
  v.filled.add(i);
}

export function emptyLine(v: LineView, i: number) {
  const el = v.els[i];
  for (let c = el.lastChild; c; ) {
    const prev = c.previousSibling;
    if (!isChangeUi(c)) c.remove();
    c = prev;
  }
  delete el.dataset.filled;
  v.filled.delete(i);
}

/** The line (0-based) holding a DOM position, if it is one of `v`'s. */
export function lineIndexOf(v: LineView, node: Node | null): number | null {
  const el = (node instanceof Element ? node : node?.parentElement)?.closest<HTMLElement>(".line[data-line]");
  const i = el ? Number(el.dataset.line) - 1 : -1;
  return v.els[i] === el ? i : null;
}

/** Characters of line element `el` before a position in it, without the marks UI. */
function columnIn(el: HTMLElement, node: Node, offset: number): number {
  const r = document.createRange();
  r.setStart(el, 0);
  r.setEnd(node, offset);
  const frag = r.cloneContents();
  frag.querySelectorAll(`.${CHANGE_UI}`).forEach((x) => x.remove());
  return frag.textContent?.length ?? 0;
}

/**
 * The selected text when the selection spans lines without their text (far from the screen,
 * or Cmd+A): taken from the source. Null when every selected line is rendered (copied as shown).
 */
export function selectedSource(v: LineView, sel: Selection | null): string | null {
  if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return null;
  const range = sel.getRangeAt(0);
  const n = v.els.length;
  // the selected lines are consecutive: the first not ending before the range, the last not starting after it
  const first = lowerBound(n, (i) => range.comparePoint(v.els[i], v.els[i].childNodes.length) < 0);
  const last = lowerBound(n, (i) => range.comparePoint(v.els[i], 0) <= 0) - 1;
  if (first > last) return null;
  let rendered = 0;
  for (const i of v.filled) if (i >= first && i <= last) rendered++;
  if (rendered === last - first + 1) return null;
  const a = v.els[first].contains(range.startContainer) ? columnIn(v.els[first], range.startContainer, range.startOffset) : 0;
  const b = v.els[last].contains(range.endContainer)
    ? columnIn(v.els[last], range.endContainer, range.endOffset)
    : v.lines[last].length;
  return sliceLines(v.lines, first, a, last, b);
}
