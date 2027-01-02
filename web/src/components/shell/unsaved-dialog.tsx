"use client";

import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { Button } from "@/components/ui/button";
import type { EditSessionState } from "@/hooks/shell/use-edit-session";
import { basename } from "@/lib/files/paths";
import { COMMON_MESSAGES } from "@/lib/messages/common";

/** "Save changes to …?" when leaving the editor with unsaved edits: Save, Discard or stay. */
export function UnsavedDialog({ session }: { session: Pick<EditSessionState, "unsaved" | "savingForExit" | "dismissUnsaved" | "resolveUnsaved"> }) {
  const { unsaved, savingForExit } = session;
  return (
    <ConfirmDialog
      open={!!unsaved}
      onOpenChange={(o) => !o && session.dismissUnsaved()}
      title={<>Save changes to {basename(unsaved?.leaving ?? "") || "this file"}?</>}
      description="Your edits are not saved yet. If you discard them they are lost."
      extra={
        <Button variant="destructive" disabled={savingForExit} onClick={() => void session.resolveUnsaved("discard")}>
          Discard
        </Button>
      }
      action={savingForExit ? COMMON_MESSAGES.saving : "Save"}
      onAction={() => void session.resolveUnsaved("save")}
      keepOpen
      busy={savingForExit}
    />
  );
}
