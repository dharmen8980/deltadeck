"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useTheme } from "next-themes";
import { AlertTriangleIcon, CodeIcon, ImageIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { errorMessage } from "@/lib/api";
import { registerPreview } from "@/lib/diagrams/diagram-preview-store";
import { cachedRender, diagramTitle, renderMermaid } from "@/lib/diagrams/mermaid-render";
import { svgNaturalSize } from "@/lib/diagrams/svg-export";
import { pluralSuffix } from "@/lib/files/format";
import { DiagramPreviewDialog } from "./diagram-preview-dialog";
import { ZoomableSvg } from "./zoomable-svg";

type Result = { key: string; source: string; svg?: string; printSvg?: string; blocked?: string[]; error?: string };

/** A mermaid diagram (a fence in markdown, or a .mmd file): zoomable, with its source a click away. */
export function MermaidDiagram({
  source,
  theme,
  print = false,
  variant = "inline",
}: {
  source: string;
  theme?: "light" | "dark";
  /** the PDF print page: plain static SVG, no zoom controls */
  print?: boolean;
  /** "file": a standalone .mmd file, shown in a larger box */
  variant?: "inline" | "file";
}) {
  const { resolvedTheme: systemTheme } = useTheme();
  // `theme` forces a theme (the PDF print page is always light).
  const resolvedTheme = theme ?? systemTheme;
  const dark = resolvedTheme === "dark";
  const [result, setResult] = useState<Result | null>(null);
  const [showSource, setShowSource] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const figureRef = useRef<HTMLElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const previewId = useId();
  const key = `${dark ? "d" : "l"}:${source}`;

  useEffect(() => {
    if (resolvedTheme === undefined) return;
    let cancelled = false;
    (async () => {
      try {
        const main = await renderMermaid(source, dark);
        if (cancelled) return;
        setResult({ key, source, svg: main.svg, blocked: main.blocked });
        if (dark) {
          // Printing always uses light colours: keep a light-theme copy for @media print.
          const light = await renderMermaid(source, false).catch(() => null);
          if (!cancelled && light) setResult({ key, source, svg: main.svg, printSvg: light.svg, blocked: main.blocked });
        }
      } catch (e) {
        if (!cancelled) setResult({ key, source, error: errorMessage(e) || "Unknown mermaid error" });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [source, dark, key, resolvedTheme]);

  // Rendered before: shown at once. Else the previous result stays visible while a re-render
  // (e.g. theme change) is in flight.
  const current = useMemo<Result | null>(() => {
    if (result?.key === key || resolvedTheme === undefined) return result;
    const main = cachedRender(key);
    if (!main) return result;
    const light = dark ? cachedRender(`l:${source}`) : undefined;
    return { key, source, svg: main.svg, printSvg: light?.svg, blocked: main.blocked };
  }, [result, key, source, dark, resolvedTheme]);
  const blocked = Array.from(new Set(current?.blocked ?? []));
  const svg = current?.svg;
  const svgDark = !!current?.key.startsWith("d:");
  const svgSource = current?.source ?? source;
  const size = useMemo(() => (svg && !print ? svgNaturalSize(svg) : null), [svg, print]);
  const title = useMemo(() => diagramTitle(svgSource), [svgSource]);

  // Make the diagram reachable from the full-screen preview (previous/next).
  useEffect(() => {
    const el = figureRef.current;
    if (!el || !svg || !size) return;
    return registerPreview({ id: previewId, el, svg, source: svgSource, width: size.width, height: size.height, title, dark: svgDark });
  }, [previewId, svg, svgSource, size, title, svgDark]);

  if (current?.error) {
    return (
      <div data-pdf-state="error" className="mermaid-error my-4 rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm not-prose">
        <div className="mb-2 flex items-center gap-2 font-medium text-destructive">
          <AlertTriangleIcon className="size-4" /> Mermaid diagram failed to render
        </div>
        <pre className="mb-2 whitespace-pre-wrap break-words text-xs text-destructive/90">{current.error}</pre>
        <pre className="overflow-x-auto rounded-md bg-muted p-3 font-mono text-xs">{source}</pre>
      </div>
    );
  }

  const sourceToggle = (
    <Button size="xs" variant={size ? "ghost" : "outline"} onClick={() => setShowSource((s) => !s)}>
      {showSource ? <ImageIcon /> : <CodeIcon />} {showSource ? "Diagram" : "Source"}
    </Button>
  );
  const zoomable = !!(size && svg && !showSource);

  return (
    <figure
      ref={figureRef}
      className="mermaid-figure group relative my-4 min-h-48 not-prose"
      data-pdf-pending={current?.svg && current.key === key ? undefined : "mermaid"}
    >
      {zoomable ? null : (
        <div className="no-print absolute right-1 top-1 z-10 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-100">
          {sourceToggle}
        </div>
      )}
      {showSource ? (
        <pre className="overflow-x-auto rounded-md bg-muted p-3 font-mono text-xs">{source}</pre>
      ) : current?.svg ? (
        <>
          {zoomable && size ? (
            <ZoomableSvg
              key={current.svg}
              svg={current.svg}
              width={size.width}
              height={size.height}
              variant={variant}
              className={`mermaid-diagram${current.printSvg ? " mermaid-screen" : ""}`}
              toolbarExtra={sourceToggle}
              onOpenFullscreen={(opener) => {
                openerRef.current = opener;
                setFullscreen(true);
              }}
            />
          ) : (
            <div
              className={`mermaid-diagram overflow-x-auto rounded-lg border bg-card p-4${current.printSvg ? " mermaid-screen" : ""}`}
              dangerouslySetInnerHTML={{ __html: current.svg }}
            />
          )}
          {current.printSvg && (
            <div
              className="mermaid-diagram mermaid-print overflow-x-auto rounded-lg border bg-card p-4"
              dangerouslySetInnerHTML={{ __html: current.printSvg }}
            />
          )}
          {blocked.length > 0 && (
            <figcaption className="no-print mt-1 text-xs text-muted-foreground" title={blocked.join("\n")}>
              {blocked.length} external image{pluralSuffix(blocked.length)} blocked (shown as placeholders)
            </figcaption>
          )}
        </>
      ) : (
        <Skeleton className="h-48 w-full" />
      )}
      {size && !print ? <DiagramPreviewDialog open={fullscreen} onOpenChange={setFullscreen} startId={previewId} returnFocus={openerRef} owner={figureRef} /> : null}
    </figure>
  );
}
