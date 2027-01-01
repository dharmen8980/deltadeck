"use client";

import { AlertTriangleIcon, ClipboardCopyIcon, FileWarningIcon, LockIcon, RotateCcwIcon, SaveIcon } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { DiffView } from "@/components/diff/diff-view";
import type { EditorConflict } from "@/hooks/editor/types";

/** A protected .env file: saved with no history kept. */
export function ProtectedEditNotice() {
  return (
    <div className="flex shrink-0 items-center gap-2 border-b bg-muted/40 px-4 py-1.5 text-xs text-muted-foreground">
      <LockIcon className="size-3.5 shrink-0" aria-hidden />
      Protected file: not searched or tracked, and no history is kept (saving overwrites it).
    </div>
  );
}

/** The file was deleted or moved while editing (not counted as unsaved). */
export function MissingFileAlert({ path, secret }: { path: string; secret: boolean }) {
  return (
    <Alert className="m-2 w-auto shrink-0">
      <FileWarningIcon />
      <AlertTitle>This file no longer exists on disk</AlertTitle>
      <AlertDescription>
        {secret
          ? "It was deleted or moved. Protected files cannot be created from the editor."
          : `It was deleted or moved. Saving will create it again at ${path}.`}
      </AlertDescription>
    </Alert>
  );
}

export interface ConflictAlertProps {
  conflict: EditorConflict;
  /** the editor's text (the diff's "mine" side) */
  mine: string;
  showDiff: boolean;
  onToggleDiff: () => void;
  onOverwrite: () => void;
  onReloadTheirs: () => void;
  onCopyMine: () => void;
}

/** The disk changed under unsaved edits (or a save hit a 409): choose, with a diff. */
export function ConflictAlert({ conflict, mine, showDiff, onToggleDiff, onOverwrite, onReloadTheirs, onCopyMine }: ConflictAlertProps) {
  return (
    <Alert variant="destructive" className="m-2 w-auto shrink-0" role="alert">
      <AlertTriangleIcon />
      <AlertTitle>
        {conflict.reason === "save"
          ? "Not saved: the file was changed on disk since you opened it"
          : "The file was changed on disk while you were editing"}
      </AlertTitle>
      <AlertDescription className="w-full">
        <div className="mt-1 flex flex-wrap gap-2">
          <Button size="sm" variant="destructive" onClick={onOverwrite}>
            <SaveIcon /> Overwrite with mine
          </Button>
          <Button size="sm" variant="outline" onClick={onReloadTheirs}>
            <RotateCcwIcon /> Reload theirs (discard mine)
          </Button>
          <Button size="sm" variant="outline" onClick={onCopyMine}>
            <ClipboardCopyIcon /> Copy mine to clipboard
          </Button>
          {conflict.theirs ? (
            <Button size="sm" variant="ghost" onClick={onToggleDiff}>
              {showDiff ? "Hide changes" : "Show changes"}
            </Button>
          ) : null}
        </div>
        {conflict.theirs && showDiff ? (
          <DiffView
            className="mt-2 w-full text-foreground"
            oldText={conflict.theirs.text}
            newText={mine}
            oldLabel="on disk (theirs)"
            newLabel="editor (mine)"
          />
        ) : null}
      </AlertDescription>
    </Alert>
  );
}
