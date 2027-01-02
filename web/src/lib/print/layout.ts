// Page geometry and layout fixes of the print page (/print, the PDF export). No imports: unit tested
// with node --test (the DOM helpers are only called in the browser).

/** Paper sizes in mm, portrait. */
export const PAPER = { a4: [210, 297], letter: [215.9, 279.4] } as const satisfies Record<string, readonly [number, number]>;
export type PaperKey = keyof typeof PAPER;
/** Page margins in mm. They match MARGINS in server/deltadeck/pdf/job.py. */
export const MARGIN = { top: 18, bottom: 16, left: 16, right: 16 };

/** CSS px per mm. */
export const MM = 96 / 25.4;
/** Space taken by a figure's own padding, border and margins (see --pdf-figure-max-h). */
const FIGURE_CHROME_MM = 24;
/** A paragraph shorter than this (mm) between a heading and a figure is a lead-in line. */
const LEAD_LINE_MAX_MM = 20;
/** Slack left under a shrunk figure (mm). */
const FIGURE_SLACK_MM = 3;
/** Landscape is picked for a standalone diagram when it prints at least this much larger. */
const LANDSCAPE_GAIN = 1.15;
/** The cover's height when it is not rendered (mm), and the extra px below a rendered one. */
const COVER_FALLBACK_MM = 25;
const COVER_GAP_PX = 16;
/** Height always left to a diagram under the cover (mm). */
const DIAGRAM_MIN_H_MM = 10;

/** Printable width and height of the page in mm. */
export function contentBox(paper: PaperKey, landscape: boolean): { contentW: number; contentH: number } {
  const [pw, ph] = PAPER[paper];
  const [pageW, pageH] = landscape ? [ph, pw] : [pw, ph];
  return { contentW: pageW - MARGIN.left - MARGIN.right, contentH: pageH - MARGIN.top - MARGIN.bottom };
}

/** The page's own style sheet: @page size and margins, the printable box as CSS vars, white paper. */
export function pageCss(paper: PaperKey, landscape: boolean): string {
  const { contentW, contentH } = contentBox(paper, landscape);
  return (
    `@page { size: ${paper === "a4" ? "A4" : "letter"} ${landscape ? "landscape" : "portrait"}; ` +
    `margin: ${MARGIN.top}mm ${MARGIN.right}mm ${MARGIN.bottom}mm ${MARGIN.left}mm; }\n` +
    `:root { --pdf-content-w: ${contentW}mm; --pdf-content-h: ${contentH}mm; }\n` +
    // Only on this page (not `html:has(.pdf-doc)` in styles/pdf.css: see the note there).
    `html, body { background: #fff !important; color: #111 !important; min-height: 0; height: auto; }`
  );
}

/**
 * orientation=auto for a standalone diagram of natural `size` under a cover of `coverHeightPx`
 * (null: none rendered): whether it prints clearly larger in landscape.
 */
export function prefersLandscape(size: [number, number], coverHeightPx: number | null, paper: PaperKey): boolean {
  const coverMm = coverHeightPx !== null ? (coverHeightPx + COVER_GAP_PX) / MM : COVER_FALLBACK_MM;
  const [w, h] = size;
  const fit = (cw: number, ch: number) => Math.min(cw / w, Math.max(ch - coverMm, DIAGRAM_MIN_H_MM) / h);
  const p = contentBox(paper, false);
  const l = contentBox(paper, true);
  return fit(l.contentW, l.contentH) > fit(p.contentW, p.contentH) * LANDSCAPE_GAIN;
}

/** Plain text of the first ATX h1 outside code fences, and whether it is the first block. */
export function firstHeading(md: string): { text: string; first: boolean } | null {
  let fence: string | null = null;
  let seenBlock = false;
  for (const line of md.split("\n")) {
    const f = /^\s{0,3}(`{3,}|~{3,})/.exec(line);
    if (f) {
      if (!fence) fence = f[1][0];
      else if (f[1][0] === fence) fence = null;
      seenBlock = true;
      continue;
    }
    if (fence) continue;
    const m = /^\s{0,3}#\s+(.+?)\s*#*\s*$/.exec(line);
    if (m) {
      const text = m[1]
        .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
        .replace(/[`*_~]/g, "")
        .replace(/<[^>]+>/g, "")
        .trim();
      return text ? { text, first: !seenBlock } : null;
    }
    if (line.trim()) seenBlock = true;
  }
  return null;
}

/** Natural size of a rendered mermaid SVG (viewBox), or null. */
export function svgSize(svg: SVGSVGElement | null): [number, number] | null {
  if (!svg) return null;
  const vb = svg.viewBox?.baseVal;
  if (vb && vb.width > 0 && vb.height > 0) return [vb.width, vb.height];
  const r = svg.getBoundingClientRect();
  return r.width > 0 && r.height > 0 ? [r.width, r.height] : null;
}

const isHeading = (el: Element | null): boolean => !!el && /^H[1-6]$/.test(el.tagName);

/** Block-level figures of the article: a paragraph holding only images, or a diagram. */
function isFigureBlock(el: Element): boolean {
  if (el.matches(".mermaid-figure")) return true;
  if (el.tagName === "IMG") return true;
  return el.tagName === "P" && !!el.querySelector("img") && !(el.textContent ?? "").trim();
}

/**
 * Figures are capped at about the printable height, so a heading (or a heading and a short
 * lead-in line) right before a tall figure cannot share its page; Chrome then keeps the
 * figure whole and leaves the heading alone on a page. Shrink such figures by the height of
 * that lead so heading and figure fit on one page together.
 */
export function fitFiguresAfterHeadings(article: HTMLElement, contentHmm: number) {
  for (const child of Array.from(article.children)) {
    if (!(child instanceof HTMLElement) || !isFigureBlock(child)) continue;
    child.style.removeProperty("--pdf-figure-max-h");
    let lead: HTMLElement | null = null;
    let prev = child.previousElementSibling;
    if (prev instanceof HTMLElement && !isHeading(prev) && prev.tagName === "P" &&
        prev.getBoundingClientRect().height < LEAD_LINE_MAX_MM * MM && isHeading(prev.previousElementSibling)) {
      lead = prev;
      prev = prev.previousElementSibling;
      lead.style.breakAfter = "avoid"; // the lead-in line travels with its figure
    }
    while (isHeading(prev)) {
      lead = prev as HTMLElement;
      prev = lead.previousElementSibling;
    }
    if (!lead) continue;
    const leadMm = (child.getBoundingClientRect().top - lead.getBoundingClientRect().top) / MM;
    if (leadMm <= 0 || leadMm > contentHmm / 3) continue;
    const maxMm = Math.floor(contentHmm - leadMm - FIGURE_CHROME_MM - FIGURE_SLACK_MM);
    child.style.setProperty("--pdf-figure-max-h", `${maxMm}mm`);
  }
}
