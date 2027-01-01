// Mermaid diagram safety: external images in the source are swapped for a local
// placeholder before rendering, and any left in the rendered SVG are neutralised.
// The app never loads remote resources.

// Placeholder used instead of external images.
export const BLOCKED_IMG =
  "data:image/svg+xml;base64," +
  (typeof btoa === "function"
    ? btoa(
        '<svg xmlns="http://www.w3.org/2000/svg" width="56" height="56" viewBox="0 0 56 56">' +
          '<rect x="2" y="2" width="52" height="52" rx="8" fill="#e5e7eb" stroke="#9ca3af" stroke-width="2" stroke-dasharray="4 3"/>' +
          '<path d="M18 18 L38 38 M38 18 L18 38" stroke="#9ca3af" stroke-width="3" stroke-linecap="round"/></svg>',
      )
    : "");

const EXTERNAL = /^\s*(?:[a-z][a-z0-9+.-]*:)?\/\//i;

export function isExternal(url: string): boolean {
  const u = url.trim();
  if (/^(data|blob):/i.test(u)) return false;
  return EXTERNAL.test(u) || /^[a-z][a-z0-9+.-]*:/i.test(u);
}

/**
 * Replace external image references in mermaid source before rendering:
 * `node@{ img: "https://..." }` and `<img src="https://...">` in labels.
 * Returns the rewritten source and the list of blocked URLs.
 */
export function stripExternalImages(source: string): { source: string; blocked: string[] } {
  const blocked: string[] = [];
  let out = source.replace(
    /(\bimg\s*:\s*)(["'])([^"'\n]*)\2/g,
    (m, pre: string, q: string, url: string) => {
      if (!isExternal(url)) return m;
      blocked.push(url);
      return `${pre}${q}${BLOCKED_IMG}${q}`;
    },
  );
  out = out.replace(/(\bimg\s*:\s*)(https?:\/\/[^\s,}]+)/gi, (_m, pre: string, url: string) => {
    blocked.push(url);
    return `${pre}"${BLOCKED_IMG}"`;
  });
  out = out.replace(/(<img\b[^>]*?\bsrc\s*=\s*)(["'])([^"']*)\2/gi, (m, pre: string, q: string, url: string) => {
    if (!isExternal(url)) return m;
    blocked.push(url);
    return `${pre}${q}${BLOCKED_IMG}${q}`;
  });
  return { source: out, blocked };
}

/** Last line of defence: neutralise any remote image/resource left in the rendered SVG. */
export function scrubSvg(svg: string, blocked: string[]): string {
  if (typeof DOMParser === "undefined") return svg;
  const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
  if (doc.querySelector("parsererror")) return svg;
  let changed = false;
  doc.querySelectorAll("image, img, use, feImage").forEach((el) => {
    for (const attr of ["href", "xlink:href", "src"]) {
      const v = el.getAttribute(attr);
      if (v && isExternal(v)) {
        blocked.push(v);
        el.setAttribute(attr, BLOCKED_IMG);
        changed = true;
      }
    }
  });
  return changed ? new XMLSerializer().serializeToString(doc.documentElement) : svg;
}
