"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { cn } from "cn";
import { ChevronLeftIcon, ChevronRightIcon, CopyIcon, FileCodeIcon, ImageDownIcon, XIcon } from "lucide-react";
import { DialogClose, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { TooltipButton } from "@/components/common/tooltip-button";
import { usePanZoom } from "@/hooks/use-pan-zoom";
import { useRoute } from "@/hooks/use-route";
import { basename } from "@/lib/files/paths";
import { saveBlob } from "@/lib/util/download";
import { EXPORT_BG, PNG_PROBE_SIDE } from "@/lib/diagrams/constants";
import type { PreviewItem } from "@/lib/diagrams/diagram-preview-store";
import { diagramBackground, pngScale, standaloneSvg, svgToPng } from "@/lib/diagrams/svg-export";
import { ZoomContent, ZoomControls } from "./zoom-controls";

/** Arrow keys pan this many px (with Shift: the larger step). */
const KEY_PAN_STEP = 60;
const KEY_PAN_STEP_FAST = 240;

/** One diagram in the full-screen preview: zoom and pan, previous/next, copy and download. */
export function PreviewPane({
  item,
  index,
  count,
  onStep,
}: {
  item: PreviewItem;
  index: number;
  count: number;
  onStep?: (delta: number) => void;
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const pz = usePanZoom(stageRef, { width: item.width, height: item.height, padding: 24, maxFit: 2, wheel: "always", panAtFit: true });
  const { path } = useRoute();
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  // The inline copy stays in the page: give this copy's ids (styles, markers) their own names.
  const svg = useMemo(() => {
    const id = /<svg\b[^>]*?\sid="([^"]+)"/.exec(item.svg)?.[1];
    return id ? item.svg.split(id).join(`${id}-pv${uid}`) : item.svg;
  }, [item.svg, uid]);
  const { xml, background } = useMemo(
    () => standaloneSvg(item.svg, item.width, item.height, diagramBackground(item.source), item.dark ? EXPORT_BG.dark : EXPORT_BG.light),
    [item],
  );
  const [pngOk, setPngOk] = useState<boolean | null>(null);

  useEffect(() => {
    // A tiny test render tells whether the canvas would be tainted (e.g. by foreignObject labels).
    let cancelled = false;
    svgToPng(xml, item.width, item.height, Math.min(1, PNG_PROBE_SIDE / Math.max(item.width, item.height)), background)
      .then((b) => !cancelled && setPngOk(!!b))
      .catch(() => !cancelled && setPngOk(false));
    return () => {
      cancelled = true;
    };
  }, [xml, item.width, item.height, background]);

  useEffect(() => {
    // previous/next remounts this pane: keep the keyboard focus on the stage
    const stage = stageRef.current;
    if (stage && !stage.contains(document.activeElement)) stage.focus({ preventScroll: true });
  }, []);

  const isMarkdown = /\.(md|markdown|mdx)$/i.test(path);
  const base = (basename(path) || "diagram").replace(/\.[^.]+$/, "");
  const fileBase = isMarkdown ? `${base}-diagram-${index + 1}` : base;
  const counter = count > 1 ? `Diagram ${index + 1} of ${count}` : "";
  const title = item.title || counter || (path ? basename(path) : "Diagram");

  const downloadSvg = () => saveBlob(new Blob([xml], { type: "image/svg+xml" }), `${fileBase}.svg`);
  const downloadPng = async () => {
    const blob = await svgToPng(xml, item.width, item.height, pngScale(item.width, item.height), background).catch(() => null);
    if (blob) saveBlob(blob, `${fileBase}.png`);
    else {
      setPngOk(false);
      toast.error("Could not create a PNG of this diagram");
    }
  };
  const copySvg = async () => {
    try {
      await navigator.clipboard.writeText(xml);
      toast.success("SVG copied to the clipboard");
    } catch (e) {
      toast.error("Could not copy the SVG", { description: (e as Error).message || String(e) });
    }
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const pan = e.shiftKey ? KEY_PAN_STEP_FAST : KEY_PAN_STEP;
    switch (e.key) {
      case "+":
      case "=":
        pz.zoomIn();
        break;
      case "-":
      case "_":
        pz.zoomOut();
        break;
      case "0":
        pz.reset();
        break;
      case "ArrowLeft":
        pz.panBy(pan, 0);
        break;
      case "ArrowRight":
        pz.panBy(-pan, 0);
        break;
      case "ArrowUp":
        pz.panBy(0, pan);
        break;
      case "ArrowDown":
        pz.panBy(0, -pan);
        break;
      case "PageUp":
        if (!onStep) return;
        onStep(-1);
        break;
      case "PageDown":
        if (!onStep) return;
        onStep(1);
        break;
      default:
        return;
    }
    e.preventDefault();
    e.stopPropagation();
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col" onKeyDown={onKeyDown}>
      <div className="flex flex-wrap items-center gap-1 border-b px-3 py-2">
        <div className="flex min-w-0 flex-1 items-baseline gap-2 pr-2">
          <DialogTitle className="truncate">{title}</DialogTitle>
          {item.title && counter ? <span className="shrink-0 text-xs text-muted-foreground">{counter}</span> : null}
        </div>
        <div role="toolbar" aria-label="Diagram controls" className="flex flex-wrap items-center gap-0.5">
          {onStep ? (
            <>
              <TooltipButton label="Previous diagram" keys="PgUp" size="icon-sm" onClick={() => onStep(-1)}>
                <ChevronLeftIcon />
              </TooltipButton>
              <TooltipButton label="Next diagram" keys="PgDn" size="icon-sm" onClick={() => onStep(1)}>
                <ChevronRightIcon />
              </TooltipButton>
              <span className="mx-1 h-5 w-px bg-border" aria-hidden />
            </>
          ) : null}
          <ZoomControls pz={pz} large shortcuts />
          <span className="mx-1 h-5 w-px bg-border" aria-hidden />
          <TooltipButton label="Copy SVG" size="icon-sm" onClick={copySvg}>
            <CopyIcon />
          </TooltipButton>
          <TooltipButton label="Download SVG" size="icon-sm" onClick={downloadSvg}>
            <FileCodeIcon />
          </TooltipButton>
          {pngOk ? (
            <TooltipButton label="Download PNG" size="icon-sm" onClick={downloadPng}>
              <ImageDownIcon />
            </TooltipButton>
          ) : null}
          <span className="mx-1 h-5 w-px bg-border" aria-hidden />
          <DialogClose asChild>
            <TooltipButton label="Close" keys="Esc" size="icon-sm">
              <XIcon />
            </TooltipButton>
          </DialogClose>
        </div>
      </div>
      <div
        ref={stageRef}
        data-zoom-stage=""
        tabIndex={0}
        role="group"
        aria-roledescription="zoomable diagram"
        aria-label={title}
        className={cn(
          "relative min-h-0 flex-1 overflow-hidden bg-card outline-none focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-inset",
          pz.dragging ? "cursor-grabbing" : "cursor-grab",
        )}
        style={{ touchAction: "none" }}
        {...pz.handlers}
      >
        <ZoomContent svg={svg} width={item.width} height={item.height} view={pz.view} animate={pz.animate && !pz.dragging} />
      </div>
      <DialogDescription className="border-t px-3 py-1.5 text-xs">
        Scroll or pinch to zoom, drag or use the arrow keys to pan, + / - to zoom, 0 to fit, Esc to close.
      </DialogDescription>
    </div>
  );
}
