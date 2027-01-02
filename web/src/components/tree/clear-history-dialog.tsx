"use client";

import { useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/common/confirm-dialog";

/** Confirm step of "Clear history…" (filter menu > Changes); outside the menu so focus returns properly. */
export function ClearHistoryDialog({ open, onOpenChange, onClear }: { open: boolean; onOpenChange: (o: boolean) => void; onClear: () => Promise<boolean> }) {
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    const ok = await onClear();
    setBusy(false);
    onOpenChange(false);
    if (ok) toast("Changes history cleared");
    else toast.error("Could not clear the changes history");
  };
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={(o) => !busy && onOpenChange(o)}
      title="Clear the changes history?"
      description={
        <>
          The viewer forgets which version of each file in this folder you last viewed, and the saved copies used for
          the highlights and diffs. Every dot and banner goes away, in every tab. Files count as never opened: they
          get a dot again only after you view them and they change. This cannot be undone.
        </>
      }
      action={busy ? "Clearing..." : "Clear history"}
      actionVariant="destructive"
      onAction={() => void run()}
      keepOpen
      busy={busy}
    />
  );
}
