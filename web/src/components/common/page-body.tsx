"use client";

import type { ReactNode } from "react";

/** The padding of a view in the main area (banners and notices above the content line up with it). */
const PAGE_BODY = "px-4 py-4 md:px-8";

export function PageBody({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={className ? `${className} ${PAGE_BODY}` : PAGE_BODY}>{children}</div>;
}
