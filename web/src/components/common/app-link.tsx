"use client";

import type { ComponentProps, MouseEvent } from "react";
import { viewerHref } from "@/lib/files/paths";

/** A click that opens in place: not Cmd/Ctrl/Shift-click or another button (new tab, window). */
export function isPlainClick(e: MouseEvent): boolean {
  return !(e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0);
}

/** A link to `path` in the viewer: a plain click calls `onOpen` in place, a modified click keeps
 * the browser's default (new tab or window). An `onClick` (a Slot parent's) runs after that. */
export function AppLink({
  path,
  hash,
  onOpen,
  onClick,
  ...props
}: Omit<ComponentProps<"a">, "href"> & { path: string; hash?: string; onOpen: () => void }) {
  return (
    <a
      href={viewerHref(path, hash)}
      {...props}
      onClick={(e) => {
        if (isPlainClick(e)) {
          e.preventDefault();
          onOpen();
        }
        onClick?.(e);
      }}
    />
  );
}
