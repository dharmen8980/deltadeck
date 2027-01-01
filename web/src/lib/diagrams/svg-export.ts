// Diagram SVG for the full-screen preview's export (components/viewers/diagrams/preview-pane.tsx):
// its natural size, a standalone SVG document with a background, and a PNG via canvas.
// No "@/" imports.

import { CANVAS_MAX_PIXELS, CANVAS_MAX_SIDE, EXPORT_BG, PNG_MAX_SCALE, PNG_MIN_SCALE } from "./constants.ts";

/** min-x, min-y, width, height */
const VIEWBOX_PARTS = 4;

/** Natural size of an SVG from its markup (viewBox, else width/height), or null. */
export function svgNaturalSize(svg: string): { width: number; height: number } | null {
  const tag = /<svg\b[^>]*>/i.exec(svg)?.[0];
  if (!tag) return null;
  const vb = /\sviewBox\s*=\s*["']([^"']+)["']/i.exec(tag);
  if (vb) {
    const p = vb[1].trim().split(/[\s,]+/).map(Number);
    if (p.length === VIEWBOX_PARTS && p[2] > 0 && p[3] > 0) return { width: p[2], height: p[3] };
  }
  const w = /\swidth\s*=\s*["']([\d.]+)(?:px)?["']/i.exec(tag);
  const h = /\sheight\s*=\s*["']([\d.]+)(?:px)?["']/i.exec(tag);
  return w && h && +w[1] > 0 && +h[1] > 0 ? { width: +w[1], height: +h[1] } : null;
}

/**
 * Background a diagram asks for in its `%%{init}%%` directive or front-matter config:
 * `themeVariables.background`, else light for any theme other than "dark". Null: none set.
 */
export function diagramBackground(source: string): string | null {
  const fm = /^\s*---[ \t]*\r?\n([\s\S]*?)\r?\n[ \t]*---/.exec(source)?.[1] ?? "";
  const directives = Array.from(source.matchAll(/%%\{\s*init(?:ialize)?\s*:([\s\S]*?)\}%%/g), (m) => m[1]).join("\n");
  const config = `${fm}\n${directives}`;
  const bg = /["']?\bbackground["']?\s*:\s*(["'])([^"'\n]+)\1/.exec(config)?.[2] ?? /["']?\bbackground["']?\s*:\s*([a-z]+)\s*$/im.exec(config)?.[1];
  if (bg && CSS.supports("color", bg.trim())) return bg.trim();
  const theme = /["']?\btheme["']?\s*:\s*["']?([a-z]+)/i.exec(config)?.[1];
  if (!theme) return null;
  return theme.toLowerCase() === "dark" ? EXPORT_BG.dark : EXPORT_BG.light;
}

/**
 * A standalone SVG document: explicit size, a background (the diagram's own: an inline one,
 * else `ownBg` from its `%%{init}%%` / front-matter config, else `fallbackBg`), XML serialisation.
 */
export function standaloneSvg(
  svg: string,
  width: number,
  height: number,
  ownBg: string | null,
  fallbackBg: string,
): { xml: string; background: string } {
  // mermaid output is HTML-serialised (e.g. <br> in labels): parse as HTML, write XML.
  const tpl = document.createElement("template");
  tpl.innerHTML = svg;
  const root = tpl.content.querySelector("svg");
  if (!root) return { xml: svg, background: ownBg ?? fallbackBg };
  const background = root.style.backgroundColor || ownBg || fallbackBg;
  root.setAttribute("width", String(Math.ceil(width)));
  root.setAttribute("height", String(Math.ceil(height)));
  root.style.removeProperty("max-width");
  root.style.backgroundColor = background;
  return { xml: `<?xml version="1.0" encoding="UTF-8"?>\n${new XMLSerializer().serializeToString(root)}`, background };
}

/** Rasterise an SVG document via canvas. Null when the canvas is tainted or the browser refuses. */
export async function svgToPng(xml: string, width: number, height: number, scale: number, background: string): Promise<Blob | null> {
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}`;
  await img.decode();
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  try {
    return await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  } catch {
    return null; // SecurityError: tainted canvas
  }
}

/** Up to 2x, within canvas limits (16384 px a side, ~120 Mpx). */
export function pngScale(width: number, height: number): number {
  return Math.max(
    PNG_MIN_SCALE,
    Math.min(PNG_MAX_SCALE, CANVAS_MAX_SIDE / width, CANVAS_MAX_SIDE / height, Math.sqrt(CANVAS_MAX_PIXELS / (width * height))),
  );
}
