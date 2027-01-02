"use client";

import { AlertDialogAction } from "@/components/ui/alert-dialog";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import type { JsonProblem } from "@/lib/edit/json-problem";

export interface JsonErrorDialogProps {
  problem: JsonProblem | null;
  onClose: () => void;
  onGoto: (p: JsonProblem) => void;
  onSaveAnyway: () => void;
}

/** Saving invalid JSON asks first: line / column, Go to error, Save anyway. */
export function JsonErrorDialog({ problem, onClose, onGoto, onSaveAnyway }: JsonErrorDialogProps) {
  return (
    <ConfirmDialog
      open={!!problem}
      onOpenChange={(o) => !o && onClose()}
      title="This is not valid JSON"
      description={
        <>
          Line {problem?.line}, column {problem?.col}: {problem?.message}
        </>
      }
      extra={
        <AlertDialogAction
          variant="outline"
          onClick={() => {
            if (problem) onGoto(problem);
          }}
        >
          Go to error
        </AlertDialogAction>
      }
      action="Save anyway"
      actionVariant="destructive"
      onAction={onSaveAnyway}
    />
  );
}
