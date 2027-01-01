"use client";

import type { Dispatch, SetStateAction } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { NameState } from "@/hooks/editor/file-ops-types";
import { joinPath as join } from "@/lib/edit/file-ops-plan";
import { foldName, validateName, type NameRules } from "@/lib/edit/name-rules";
import { COMMON_MESSAGES } from "@/lib/messages/common";

/** Server name rules, then folded collisions; the server stays authoritative. */
function nameErrorOf(st: NameState | null, rules: NameRules, existing: Set<string>): string | null {
  if (!st) return null;
  const v = st.value;
  const err = validateName(v.trim(), rules);
  if (err) return err;
  const target = join(st.dir, v.trim());
  // a case-only rename of the same item is fine
  if (st.mode === "rename" && st.path && foldName(target) === foldName(st.path)) return null;
  if (existing.has(foldName(target))) return "Something with that name already exists here.";
  return null;
}

function titleOf(st: NameState | null): string {
  if (st?.mode === "newFile") return "New file";
  if (st?.mode === "newFolder") return "New folder";
  if (st?.mode === "duplicate") return "Duplicate file";
  return `Rename ${st?.isDir ? "folder" : "file"}`;
}

export interface NameDialogProps {
  state: NameState | null;
  setState: Dispatch<SetStateAction<NameState | null>>;
  busy: boolean;
  rules: NameRules;
  /** existing names, folded */
  existing: Set<string>;
  onSubmit: () => void;
  onCloseAutoFocus: (e: Event) => void;
}

/** New file / folder, rename and duplicate: validates as you type and selects the stem. */
export function NameDialog({ state, setState, busy, rules, existing, onSubmit, onCloseAutoFocus }: NameDialogProps) {
  const nameError = nameErrorOf(state, rules, existing);
  return (
    <Dialog open={!!state} onOpenChange={(o) => !o && !busy && setState(null)}>
      <DialogContent onCloseAutoFocus={onCloseAutoFocus}>
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!nameError) onSubmit();
          }}
        >
          <DialogHeader>
            <DialogTitle>{titleOf(state)}</DialogTitle>
            <DialogDescription>
              In <code className="text-xs">{state?.dir || COMMON_MESSAGES.rootFolder}</code>.
              {state?.mode === "rename" ? " Links inside other documents are not updated." : null}
            </DialogDescription>
          </DialogHeader>
          <Input
            autoFocus
            value={state?.value ?? ""}
            onChange={(e) => setState((s) => (s ? { ...s, value: e.target.value } : s))}
            onFocus={(e) => {
              // Select the stem so typing replaces the name but keeps the extension.
              const v = e.target.value;
              const i = state?.mode === "newFolder" || state?.isDir ? -1 : v.lastIndexOf(".");
              e.target.setSelectionRange(0, i > 0 ? i : v.length);
            }}
            aria-label="Name"
            aria-invalid={!!nameError}
            aria-describedby="name-error"
            spellCheck={false}
            autoComplete="off"
          />
          <p id="name-error" className="min-h-4 text-xs text-destructive" aria-live="polite">
            {nameError ?? ""}
          </p>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setState(null)} disabled={busy}>
              Cancel
            </Button>
            <Button type="submit" disabled={!!nameError || busy}>
              {state?.mode === "rename" ? "Rename" : state?.mode === "duplicate" ? "Duplicate" : "Create"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
