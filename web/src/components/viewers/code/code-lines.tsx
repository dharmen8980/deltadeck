"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useRoute } from "@/hooks/use-route";
import { useCodeTheme, useColorScheme } from "@/lib/highlight/code-theme-pref";
import { highlightLines, type ShikiLang } from "@/lib/highlight";
import { cn } from "@/lib/utils";
import { useCodeLinesCopy, useCodeLinesFind } from "@/hooks/viewers/use-code-lines";
import { parseLineHash } from "@/lib/highlight/code-lines";
import { HIGHLIGHT_MAX_BYTES } from "@/lib/highlight/constants";
import { emptyLine, fillLine, lineIndexOf, type LineView } from "@/lib/highlight/code-lines-dom";
import { applyCodeMarks, toggleRemoved, type AppliedCodeMarks } from "@/lib/diff/code-marks-dom";
import { linesWithin, maxColumns, planWindow } from "@/lib/highlight/code-window";
import type { LineMarks } from "@/lib/diff/line-marks";

/** Lines get their text from half a screen above the viewport to this many screens from its top. */
const FILL_BELOW_SCREENS = 1.5;
/** A click this far into a line (its number) or less sets `#L<n>`; the gutter width when unknown. */
const GUTTER_SLACK_PX = 4;
const GUTTER_FALLBACK_PX = 40;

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
      const want = linesWithin(v.els.length, (i) => v.els[i].getBoundingClientRect(), -h / 2, h * FILL_BELOW_SCREENS);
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
    const printing = (all: boolean) => () => {
      if (!view.current) return;
      view.current.all = all;
      update();
    };
    const before = printing(true);
    const after = printing(wrap);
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

  useCodeLinesFind(ref, view, code, update);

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
    const gutter = parseFloat(getComputedStyle(line, "::before").width || "0") || GUTTER_FALLBACK_PX;
    const x = e.clientX - line.getBoundingClientRect().left;
    if (x <= gutter + GUTTER_SLACK_PX) {
      const n = line.dataset.line;
      if (n) setHash(`L${n}`, true);
    }
  };

  useCodeLinesCopy(ref, view, marks);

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
