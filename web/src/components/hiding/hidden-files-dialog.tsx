"use client";

// Hidden files (the eye button in the sidebar): what is hidden in the open folder, from
// GET /api/hiding/items, grouped as Built-in, Dotfiles, Git-ignored, Hidden by you and Protected. An eye
// toggle means "visible": open shows that exact path, crossed out hides it (POST /api/hiding/update).
// Only the topmost hidden items are listed; a hidden folder lists its children when expanded
// (/api/hidden), and file counts come lazily and bounded (/api/hiding/count). Works in read-only
// and desktop mode: the server writes only to its data dir.

import { useCallback, type ReactNode } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { HiddenFilesBody } from "@/components/hiding/hidden-files-body";
import { DOCS_URLS } from "@/lib/constants/links";

export function HiddenFilesDialog({
  root,
  open,
  onOpenChange,
  onOpen,
  children,
}: {
  root: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onOpen: (path: string, isDir: boolean) => void;
  /** the DialogTrigger (focus returns to it on close) */
  children?: ReactNode;
}) {
  const openPath = useCallback(
    (path: string, isDir: boolean) => {
      onOpenChange(false);
      onOpen(path, isDir);
    },
    [onOpen, onOpenChange],
  );
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {children}
      <DialogContent className="flex max-h-[85svh] flex-col gap-3 sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Hidden files</DialogTitle>
          <DialogDescription>
            Items with an open eye show in the sidebar, search and change tracking. A crossed-out eye means hidden.
          </DialogDescription>
          <p className="text-xs text-muted-foreground">
            Saved for this folder in DeltaDeck&apos;s data dir, never in the folder.{" "}
            <a href={DOCS_URLS.hiddenFiles} target="_blank" rel="noreferrer" className="underline underline-offset-2">
              How hiding works
            </a>
          </p>
        </DialogHeader>
        {/* mounted while open only: the sticky rows and caches start fresh each time */}
        {open ? <HiddenFilesBody root={root} onOpen={openPath} /> : null}
      </DialogContent>
    </Dialog>
  );
}
