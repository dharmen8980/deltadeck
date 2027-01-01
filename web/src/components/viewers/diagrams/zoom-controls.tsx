"use client";

import type { CSSProperties } from "react";
import { ShrinkIcon, ZoomInIcon, ZoomOutIcon } from "lucide-react";
import { TooltipButton } from "@/components/common/tooltip-button";
import type { PanZoom, View } from "@/hooks/use-pan-zoom";

/** How close to the scale limits counts as at them (the zoom buttons disable). */
const SCALE_EPSILON = 1e-6;
/** The zoom level shows as a percentage. */
const PERCENT = 100;

/** Zoom out / the zoom level (resets to 100%) / zoom in / fit; `shortcuts` shows their keys. */
export function ZoomControls({ pz, large = false, shortcuts = false }: { pz: PanZoom; large?: boolean; shortcuts?: boolean }) {
  const s = pz.view?.s ?? 1;
  const size = large ? "icon-sm" : "icon-xs";
  return (
    <>
      <TooltipButton label="Zoom out" keys={shortcuts ? "-" : undefined} size={size} onClick={pz.zoomOut} disabled={!pz.view || s <= pz.minScale + SCALE_EPSILON}>
        <ZoomOutIcon />
      </TooltipButton>
      <TooltipButton
        label={`Zoom ${Math.round(s * PERCENT)}%, reset to 100%`}
        tip="Reset to 100%"
        size={large ? "sm" : "xs"}
        className="min-w-12 px-1 font-mono tabular-nums"
        onClick={() => pz.zoomTo(1)}
        disabled={!pz.view}
      >
        {Math.round(s * PERCENT)}%
      </TooltipButton>
      <TooltipButton label="Zoom in" keys={shortcuts ? "+" : undefined} size={size} onClick={pz.zoomIn} disabled={!pz.view || s >= pz.maxScale - SCALE_EPSILON}>
        <ZoomInIcon />
      </TooltipButton>
      <TooltipButton label="Fit to view" keys={shortcuts ? "0" : undefined} size={size} onClick={pz.reset} disabled={!pz.view || pz.fitted}>
        <ShrinkIcon />
      </TooltipButton>
    </>
  );
}

/** The SVG, moved and scaled to the pan-zoom view (hidden until the first fit). */
export function ZoomContent({ svg, width, height, view, animate }: { svg: string; width: number; height: number; view: View | null; animate: boolean }) {
  return (
    <div
      className="mermaid-zoom-content"
      style={
        {
          "--zw": `${width}px`,
          "--zh": `${height}px`,
          transform: view ? `translate(${view.x}px, ${view.y}px) scale(${view.s})` : undefined,
          visibility: view ? undefined : "hidden",
          transition: animate ? "transform 160ms ease-out" : undefined,
        } as CSSProperties
      }
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
