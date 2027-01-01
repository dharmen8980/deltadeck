"use client";

import type { ReactNode } from "react";

/** The dashed frame over an area while files are dragged over it, saying where a drop goes. */
export function DropOverlay({ children }: { children: ReactNode }) {
  return (
    <div className="pointer-events-none absolute inset-2 z-30 flex items-center justify-center rounded-xl border-2 border-dashed border-primary bg-background/80">
      <div className="flex items-center gap-2 text-sm font-medium">{children}</div>
    </div>
  );
}
