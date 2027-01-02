"use client";

import { useState, useSyncExternalStore } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { getPreviewVersion, previewSiblings, subscribePreviews } from "@/lib/diagrams/diagram-preview-store";
import { PreviewPane } from "./preview-pane";

/** Full-screen preview of a registered diagram, with previous/next through the page's diagrams. */
export function DiagramPreviewDialog({
  open,
  onOpenChange,
  startId,
  returnFocus,
  owner,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  startId: string;
  /** There is no DialogTrigger: the element that gets the focus back on close. */
  returnFocus?: React.RefObject<HTMLElement | null>;
  /** The opener's container: when the opener was re-rendered away, its new "Open full screen" button gets the focus. */
  owner?: React.RefObject<HTMLElement | null>;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="flex h-[92vh] w-[96vw] max-w-none flex-col gap-0 overflow-hidden p-0 sm:max-w-none"
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          (e.currentTarget as HTMLElement | null)?.querySelector<HTMLElement>("[data-zoom-stage]")?.focus({ preventScroll: true });
        }}
        onCloseAutoFocus={(e) => {
          e.preventDefault();
          let el = returnFocus?.current;
          if (!el?.isConnected) el = owner?.current?.querySelector<HTMLElement>('[aria-label="Open full screen"]') ?? owner?.current;
          if (el?.isConnected) el.focus({ preventScroll: true });
        }}
      >
        <PreviewBody startId={startId} />
      </DialogContent>
    </Dialog>
  );
}

function PreviewBody({ startId }: { startId: string }) {
  useSyncExternalStore(subscribePreviews, getPreviewVersion, getPreviewVersion);
  // The diagram on show, by id and by source. A live reload can hand a component another
  // diagram (diagrams above added/removed): the source then finds the one the user was viewing.
  const [cur, setCur] = useState<{ id: string; source: string | null; index: number }>({ id: startId, source: null, index: 0 });
  const all = previewSiblings(startId);
  const byId = all.findIndex((p) => p.id === cur.id);
  let idx = byId;
  if (cur.source !== null && (byId < 0 || all[byId].source !== cur.source)) {
    let best = -1;
    all.forEach((p, i) => {
      if (p.source === cur.source && (best < 0 || Math.abs(i - cur.index) < Math.abs(best - cur.index))) best = i;
    });
    if (best >= 0) idx = best;
  }
  if (idx < 0) idx = Math.min(cur.index, all.length - 1);
  const item = all[idx];
  if (item && (item.id !== cur.id || item.source !== cur.source || idx !== cur.index)) {
    setCur({ id: item.id, source: item.source, index: idx }); // derived state: React re-renders right away
  }
  if (!item) {
    return (
      <div className="grid flex-1 place-items-center p-6 text-muted-foreground">
        <DialogTitle>Diagram</DialogTitle>
        <DialogDescription>This diagram is no longer available.</DialogDescription>
      </div>
    );
  }
  const step =
    all.length > 1
      ? (d: number) => {
          const i = (idx + d + all.length) % all.length;
          setCur({ id: all[i].id, source: all[i].source, index: i });
        }
      : undefined;
  return <PreviewPane key={`${item.id}:${item.svg}`} item={item} index={idx} count={all.length} onStep={step} />;
}
