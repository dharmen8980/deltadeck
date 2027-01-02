"use client";

import { useState } from "react";
import { UploadIcon } from "lucide-react";
import { DropOverlay } from "@/components/common/drop-overlay";
import { hasDrag, useEditOps } from "@/components/editor/edit-context";
import { useFileDrop } from "@/hooks/use-file-drop";
import { COMMON_MESSAGES } from "@/lib/messages/common";

/** Main content area; with editing enabled, OS files dropped here are uploaded to `dropDir`. */
export function MainArea({ dropDir, acceptDrops, children }: { dropDir: string; acceptDrops: boolean; children: React.ReactNode }) {
  const ops = useEditOps();
  const [over, setOver] = useState(false);
  const drop = useFileDrop({
    accept: (dt) => (hasDrag(dt) === "files" ? "files" : null),
    effect: () => "copy",
    onOver: () => {
      if (!over) setOver(true);
    },
    onLeave: () => setOver(false),
    onDrop: (e) => {
      const files = Array.from(e.dataTransfer.files ?? []);
      if (files.length) ops?.upload(dropDir, files);
    },
  });
  // data-find-root: what find in the file searches in views that register no find source
  if (!ops || !acceptDrops) return <div data-find-root className="min-w-0 flex-1">{children}</div>;
  return (
    <div data-find-root className="relative min-w-0 flex-1" {...drop}>
      {children}
      {over ? (
        <DropOverlay>
          <UploadIcon className="size-4" /> Drop to upload to {dropDir || COMMON_MESSAGES.rootFolder}
        </DropOverlay>
      ) : null}
    </div>
  );
}
