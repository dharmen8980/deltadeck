"use client";

import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";

/** An error line with a Retry button, inside a panel (the full-page error is ViewerError). */
export function InlineError({ children, onRetry, size = "xs" }: { children: ReactNode; onRetry: () => void; size?: "xs" | "sm" }) {
  return (
    <div className={`flex items-center gap-2 ${size === "sm" ? "text-sm" : "text-xs"} text-destructive`}>
      <span className="min-w-0 flex-1">{children}</span>
      <Button size="sm" variant="outline" onClick={onRetry}>
        Retry
      </Button>
    </div>
  );
}
