"use client";

import type { Dispatch, SetStateAction } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { TrashItem } from "@/lib/edit/edit-api";
import { validatePath, type NameRules } from "@/lib/edit/name-rules";

export interface RestoreTarget {
  item: TrashItem;
  value: string;
}

export interface RestoreDialogProps {
  target: RestoreTarget | null;
  setTarget: Dispatch<SetStateAction<RestoreTarget | null>>;
  rules: NameRules;
  /** resolves true when the item is back */
  onRestore: (item: TrashItem, to: string) => Promise<boolean>;
}

/** "Restore to...": a trashed item to a path of your choice (the parent folder must exist). */
export function RestoreDialog({ target, setTarget, rules, onRestore }: RestoreDialogProps) {
  const error = target ? validatePath(target.value.trim(), rules) : null;
  return (
    <Dialog open={!!target} onOpenChange={(o) => !o && setTarget(null)}>
      <DialogContent>
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!target || error) return;
            void onRestore(target.item, target.value.trim()).then((ok) => ok && setTarget(null));
          }}
        >
          <DialogHeader>
            <DialogTitle>Restore to...</DialogTitle>
            <DialogDescription>Path relative to the docs root. The parent folder must exist.</DialogDescription>
          </DialogHeader>
          <Input
            autoFocus
            value={target?.value ?? ""}
            onChange={(e) => setTarget((r) => (r ? { ...r, value: e.target.value } : r))}
            aria-invalid={!!error}
            aria-label="Restore to path"
            className="font-mono text-xs"
          />
          {error ? <p className="text-xs text-destructive">{error}</p> : null}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={!!error}>
              Restore
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
