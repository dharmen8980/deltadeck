"use client";

import type { ReactNode } from "react";
import { Skeleton } from "@/components/ui/skeleton";

/** A loading placeholder: one skeleton bar per class in `rows`, after `children` (a header that
 * stays), in a div with `className`. The full-view placeholder is ViewerLoading. */
export function SkeletonStack({ rows, className = "space-y-2", children }: { rows: string[]; className?: string; children?: ReactNode }) {
  return (
    <div className={className}>
      {children}
      {rows.map((row, i) => (
        <Skeleton key={i} className={row} />
      ))}
    </div>
  );
}
