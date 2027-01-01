"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useRoute } from "@/hooks/use-route";
import { ApiError, errorMessage } from "@/lib/api";
import { loadContent, peekContent } from "@/lib/files/file-cache";
import { useCodeTheme, useColorScheme } from "@/lib/highlight/code-theme-pref";
import { highlightLines, langForFile, type ShikiLang } from "@/lib/highlight";
import { cn } from "@/lib/utils";
import { CodeWithOutline } from "@/components/code-outline";
import { useLineMarks } from "@/components/changes/use-line-marks";
import { useFindId, useFindSource } from "@/components/find/use-find-source";
import { HIGHLIGHT_MAX_BYTES, parseLineHash } from "@/lib/highlight/code-lines";
import { applyCodeMarks, CHANGE_UI, copyWithoutMarks, toggleRemoved, type AppliedCodeMarks } from "@/lib/diff/code-marks-dom";
import { linesWithin, lowerBound, maxColumns, planWindow, sliceLines } from "@/lib/highlight/code-window";
import { lineAtViewportTop } from "@/lib/find/skip";
import type { LineMarks } from "@/lib/diff/line-marks";
import { useAsync } from "@/hooks/use-async";
import { ViewerError, ViewerLoading, type ViewerProps } from "./common";
import { TextViewer } from "./text-viewer";

/**
 * The lines of one text, outside React: an element per line (with its `#L<n>` id, so anchors,
 * change marks and the review basket find any line), but only the lines near the screen hold
 * their text and tokens (a large file's every token in the DOM costs ~100 MB). Lines are one
 * line high with or without their text, so filling and emptying them moves nothing.
 */
interface LineView {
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
function fillLine(v: LineView, i: number) {
  const el = v.els[i];
  const label = isChangeUi(el.firstChild) ? el.firstChild : null;
  const html = v.html[i];
  if (html !== undefined) el.innerHTML = html;
  else el.textContent = v.lines[i].endsWith("\r") ? v.lines[i].slice(0, -1) : v.lines[i];
  if (label) el.prepend(label);
  el.dataset.filled = "";
  v.filled.add(i);
}

function emptyLine(v: LineView, i: number) {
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
function lineIndexOf(v: LineView, node: Node | null): number | null {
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
function selectedSource(v: LineView, sel: Selection | null): string | null {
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

/**
 * Line-numbered, optionally highlighted code with `#L<n>` anchors.
 * Clicking a line number sets the hash. `marks`: the lines changed since the
 * last view (bars, tints and changed words; gutter bars only above
 * HIGHLIGHT_MAX_BYTES), applied to the line elements (lib/diff/code-marks-dom.ts).
 * Unwrapped, only the lines near the screen have their text (LineView); wrapped
 * lines vary in height, so wrap mode renders them all, as printing does.
 */
export function CodeLines({
  code,
  lang,
  wrap = false,
  marks = null,
}: {
  code: string;
  lang: ShikiLang | null;
  wrap?: boolean;
  marks?: LineMarks | null;
}) {
  const { hash, setHash } = useRoute();
  const ref = useRef<HTMLDivElement>(null);
  const view = useRef<LineView | null>(null);
  const applied = useRef<AppliedCodeMarks | null>(null);
  const codeTheme = useCodeTheme();
  const scheme = useColorScheme();
  const lines = useMemo(() => code.split("\n"), [code]);
  const lineCount = lines.length;
  const columns = useMemo(() => maxColumns(lines), [lines]);
  const full = code.length <= HIGHLIGHT_MAX_BYTES;

  // The lines near the screen get their text, those far from it lose it again.
  const update = useCallback(() => {
    const v = view.current;
    const root = ref.current;
    if (!v || !root) return;
    let fill: number[];
    let empty: number[] = [];
    if (v.all) {
      fill = [];
      for (let i = 0; i < v.els.length; i++) if (!v.filled.has(i)) fill.push(i);
    } else {
      if (!root.getClientRects().length) return; // hidden (another tab): nothing is on screen
      const h = window.innerHeight;
      const want = linesWithin(v.els.length, (i) => v.els[i].getBoundingClientRect(), -h / 2, h * 1.5);
      const span = want ? want.end - want.start + 1 : 0;
      const keep = want ? { start: want.start - span, end: want.end + span } : null;
      // the ends of a selection keep their text, or the selection would lose its place
      const pinned = new Set(v.pinned);
      const sel = document.getSelection();
      if (sel && !sel.isCollapsed)
        for (const node of [sel.anchorNode, sel.focusNode]) {
          const i = lineIndexOf(v, node);
          if (i !== null) pinned.add(i);
        }
      ({ fill, empty } = planWindow(v.filled, want, keep, pinned));
    }
    if (!fill.length && !empty.length) return;
    for (const i of empty) emptyLine(v, i);
    for (const i of fill) fillLine(v, i);
    applied.current?.refreshWords();
  }, []);

  // A new text: one empty element per line (a reloaded file keeps the highlighting of its
  // unchanged lines until Shiki has done it again), then the lines on screen are filled.
  useLayoutEffect(() => {
    const root = ref.current;
    if (!root) return;
    const prev = view.current;
    const parts: string[] = [];
    for (let i = 1; i <= lines.length; i++) parts.push(`<span class="line" data-line="${i}" id="L${i}"></span>`);
    root.innerHTML = `<pre class="shiki" tabindex="0"><code>${parts.join("\n")}</code></pre>`;
    const pre = root.firstElementChild as HTMLElement;
    const codeEl = pre.firstElementChild as HTMLElement;
    const html = lines.map((l, i) => (prev && prev.lines[i] === l ? prev.html[i] : undefined));
    if (prev && html.some((h) => h !== undefined)) {
      pre.className = prev.pre.className;
      pre.setAttribute("style", prev.pre.getAttribute("style") ?? "");
    }
    view.current = {
      lines,
      els: Array.from(codeEl.children) as HTMLElement[],
      pre,
      html,
      filled: new Set(),
      pinned: new Set(),
      all: false,
    };
    update();
  }, [lines, update]);

  // Unwrapped, the code is as wide as its longest line even while that line has no text.
  useLayoutEffect(() => {
    const codeEl = ref.current?.querySelector<HTMLElement>("pre.shiki > code");
    if (codeEl) codeEl.style.minWidth = wrap ? "" : `max(100%, calc(var(--gutter, 3.5ch) + 1.25ch + ${columns}ch))`;
  }, [lines, columns, wrap]);

  useLayoutEffect(() => {
    const v = view.current;
    if (!v) return;
    v.all = wrap;
    update();
  }, [lines, wrap, update]);

  // Highlighting, for the colour scheme shown: from the cache when this text was highlighted
  // before (before paint: no plain flash on Back), else after the plain lines have painted, the
  // lines on screen first (lib/highlight/render.ts). Another theme or scheme: no line keeps the last one's
  // colours while waiting for its chunk.
  const themeShown = useRef(`${codeTheme}:${scheme}`);
  useLayoutEffect(() => {
    const v = view.current;
    if (!lang || !full || !v) return;
    if (themeShown.current !== `${codeTheme}:${scheme}`) {
      themeShown.current = `${codeTheme}:${scheme}`;
      v.html.fill(undefined);
      for (const i of v.filled) fillLine(v, i);
      applied.current?.refreshWords();
    }
    let cancelled = false;
    const stale = () => cancelled || view.current !== v;
    const visible = () =>
      ref.current?.getClientRects().length
        ? linesWithin(v.els.length, (i) => v.els[i].getBoundingClientRect(), 0, window.innerHeight)
        : null;
    highlightLines(
      v.lines,
      lang,
      codeTheme,
      scheme,
      (chunk) => {
        if (stale()) return;
        if (v.pre.className !== chunk.pre.className) v.pre.className = chunk.pre.className;
        if (v.pre.getAttribute("style") !== chunk.pre.style) v.pre.setAttribute("style", chunk.pre.style);
        chunk.lines.forEach((h, k) => {
          const i = chunk.start + k;
          if (v.html[i] === h) return;
          v.html[i] = h;
          if (v.filled.has(i)) fillLine(v, i);
        });
        applied.current?.refreshWords();
      },
      stale,
      visible,
    ).catch(() => {
      /* keep plain rendering */
    });
    return () => {
      cancelled = true;
    };
  }, [lines, lang, full, codeTheme, scheme]);

  useEffect(() => {
    let raf = 0;
    const schedule = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(update);
    };
    // capture: whatever scrolls (the page, a panel holding it)
    window.addEventListener("scroll", schedule, { capture: true, passive: true });
    window.addEventListener("resize", schedule);
    // shown again after being hidden, or laid out anew
    const ro = new ResizeObserver(schedule);
    if (ref.current) ro.observe(ref.current);
    // printing (and saving as PDF from the print dialog) takes every line
    const before = () => {
      if (!view.current) return;
      view.current.all = true;
      update();
    };
    const after = () => {
      if (!view.current) return;
      view.current.all = wrap;
      update();
    };
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", after);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("scroll", schedule, { capture: true });
      window.removeEventListener("resize", schedule);
      window.removeEventListener("beforeprint", before);
      window.removeEventListener("afterprint", after);
    };
  }, [update, wrap]);

  // Find in the file (components/find/): the whole text; a match in a line without its text
  // brings that line to the screen (ensureLine), then it is highlighted there.
  const findId = useFindId();
  const findText = useRef({ code, version: 0 });
  const findChanged = useFindSource(
    () => ({
      kind: "lines",
      root: () => ref.current,
      key: () => `${findId}:${findText.current.version}`,
      text: () => ({ text: findText.current.code }),
      lines: () => {
        const v = view.current;
        return (n) => (v && v.filled.has(n - 1) ? v.els[n - 1] : null);
      },
      lineAtTop: (root) => {
        const el = lineAtViewportTop(root, ".line[data-line]") as HTMLElement | null;
        return el ? Number(el.dataset.line) : null;
      },
      ensureLine: async (n) => {
        const v = view.current;
        const el = v?.els[n - 1];
        if (!v || !el) return;
        v.pinned = new Set([n - 1]);
        el.scrollIntoView({ block: "center" });
        update();
      },
    }),
    [findId],
  );
  useEffect(() => {
    if (findText.current.code === code) return;
    findText.current = { code, version: findText.current.version + 1 };
    findChanged();
  }, [code, findChanged]);

  const target = parseLineHash(hash);

  // Before paint, so the new lines never show without their marks.
  useLayoutEffect(() => {
    const root = ref.current;
    if (!root || !marks) return;
    const m = applyCodeMarks(root, marks, full);
    applied.current = m;
    return () => {
      applied.current = null;
      m.dispose();
    };
  }, [lines, marks, full]);

  useEffect(() => {
    const root = ref.current;
    const v = view.current;
    if (!root || !v) return;
    root.querySelectorAll(".line.is-target").forEach((el) => el.classList.remove("is-target"));
    if (target === null) return;
    const el = v.els[target - 1];
    if (el) {
      el.classList.add("is-target");
      el.scrollIntoView({ block: "center" });
    }
  }, [lines, target]);

  const onClick = (e: React.MouseEvent) => {
    const toggle = (e.target as HTMLElement).closest<HTMLElement>(".code-removed-toggle");
    if (toggle) {
      const run = marks?.removed[Number(toggle.closest<HTMLElement>(".code-removed")?.dataset.run)];
      if (run) toggleRemoved(toggle, run);
      return;
    }
    const line = (e.target as HTMLElement).closest<HTMLElement>(".line");
    if (!line) return;
    const gutter = parseFloat(getComputedStyle(line, "::before").width || "0") || 40;
    const x = e.clientX - line.getBoundingClientRect().left;
    if (x <= gutter + 4) {
      const n = line.dataset.line;
      if (n) setHash(`L${n}`, true);
    }
  };

  // Copying never takes the marks' labels or the removed lines along, and takes the lines
  // without their text from the source. On the document, as Cmd+A selects from outside the
  // code: a selection taking in lines without their text copies just the code.
  const marksRef = useRef(marks);
  useEffect(() => {
    marksRef.current = marks;
  });
  useEffect(() => {
    const onCopy = (e: ClipboardEvent) => {
      const root = ref.current;
      const v = view.current;
      const sel = document.getSelection();
      if (!root || !v || !e.clipboardData || !sel || sel.rangeCount === 0 || !sel.getRangeAt(0).intersectsNode(root)) return;
      const text = selectedSource(v, sel) ?? (marksRef.current ? copyWithoutMarks(root, sel) : null);
      if (text === null) return;
      e.clipboardData.setData("text/plain", text);
      e.preventDefault();
    };
    document.addEventListener("copy", onCopy);
    return () => document.removeEventListener("copy", onCopy);
  }, []);

  return (
    <div
      ref={ref}
      onClick={onClick}
      className={cn(
        "code-block code-lines overflow-x-auto bg-code font-mono text-[13px]",
        wrap && "code-wrap [&_.line]:whitespace-pre-wrap [&_.line]:break-all",
        marks && !full && "code-marks-bars",
      )}
      style={{ ["--gutter" as string]: `${String(lineCount).length + 1}ch` }}
    />
  );
}

export function CodeViewer({ file, reloadKey }: ViewerProps) {
  const tooBig = file.size > HIGHLIGHT_MAX_BYTES;
  const { data, error, loading } = useAsync(
    tooBig ? "" : file.path,
    reloadKey,
    (signal) => (tooBig ? Promise.resolve(null) : loadContent(file, signal)),
    "",
    () => (tooBig ? undefined : peekContent(file)),
  );
  const large = tooBig || (error instanceof ApiError && error.status === 413);
  // Changes since the last view: on the code, and as dots in the outline.
  const marks = useLineMarks(large ? undefined : (data?.text ?? ""), { words: !large });
  if (large)
    return (
      <CodeWithOutline file={file} text={null} changes={marks}>
        <TextViewer file={file} reloadKey={reloadKey} marks={marks} />
      </CodeWithOutline>
    );
  if (data)
    return (
      <CodeWithOutline file={file} text={data.text} changes={marks}>
        <CodeLines code={data.text} lang={langForFile(file.name, file.ext)} marks={marks} />
      </CodeWithOutline>
    );
  if (error) return <ViewerError message={errorMessage(error)} file={file} />;
  return loading ? <ViewerLoading /> : null;
}
