"use client";

import { useRef, type ReactNode } from "react";
import { cn } from "cn";
import { MaximizeIcon } from "lucide-react";
import { TooltipButton } from "@/components/common/tooltip-button";
import { usePanZoom } from "@/hooks/use-pan-zoom";
import { ZoomContent, ZoomControls } from "./zoom-controls";

/** The "file" variant (a .mmd file) fits small diagrams up to this scale; inline ones stay at most 1. */
const FILE_MAX_FIT = 1.5;

/**
 * An SVG shown in a fixed box with zoom and pan. Inline the box has the size the plain SVG
 * had (width up to the column, aspect ratio kept), so the page does not move; the "file"
 * variant is 60vh to 80vh tall. Render inside a `relative group` parent: the toolbar is
 * positioned at its top-right. Key it on the SVG so new content starts fitted.
 */
export function ZoomableSvg({
  svg,
  width,
  height,
  variant = "inline",
  className,
  toolbarExtra,
  onOpenFullscreen,
}: {
  svg: string;
  width: number;
  height: number;
  variant?: "inline" | "file";
  className?: string;
  toolbarExtra?: ReactNode;
  /** called with the button, which gets the focus back when the preview closes */
  onOpenFullscreen?: (opener: HTMLElement) => void;
}) {
  const layerRef = useRef<HTMLDivElement>(null);
  const pz = usePanZoom(layerRef, { width, height, padding: 16, maxFit: variant === "file" ? FILE_MAX_FIT : 1, wheel: "modifier" });
  return (
    <>
      <div
        role="toolbar"
        aria-label="Diagram controls"
        className={cn(
          "no-print absolute right-1 top-1 z-10 flex items-center gap-0.5 rounded-md border bg-background/90 p-0.5 opacity-0 shadow-xs backdrop-blur-sm transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-100",
          !pz.fitted && "opacity-100",
        )}
      >
        <ZoomControls pz={pz} />
        {onOpenFullscreen ? (
          <TooltipButton label="Open full screen" size="icon-xs" onClick={(e) => onOpenFullscreen(e.currentTarget)}>
            <MaximizeIcon />
          </TooltipButton>
        ) : null}
        {toolbarExtra}
      </div>
      <div className={cn("mermaid-zoom relative overflow-hidden rounded-lg border bg-card p-4", variant === "file" && "min-h-[60vh] max-h-[80vh]", className)}>
        <div className="mermaid-zoom-sizer" style={{ maxWidth: width, aspectRatio: `${width} / ${height}` }} />
        <div
          ref={layerRef}
          className={cn("mermaid-zoom-layer", pz.canPan && (pz.dragging ? "cursor-grabbing" : "cursor-grab"))}
          style={{ touchAction: pz.canPan ? "none" : undefined }}
          {...pz.handlers}
        >
          <ZoomContent svg={svg} width={width} height={height} view={pz.view} animate={pz.animate && !pz.dragging} />
        </div>
      </div>
    </>
  );
}
