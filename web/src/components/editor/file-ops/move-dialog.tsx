"use client";

import type { Dispatch, SetStateAction } from "react";
import { FolderIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { MoveState } from "@/hooks/editor/file-ops-types";
import { joinPath as join } from "@/lib/edit/file-ops-plan";
import { basename, dirname } from "@/lib/files/paths";

/** why `dir` cannot take the item, or null */
function moveInvalid(st: MoveState | null, dir: string): string | null {
  if (!st) return null;
  if (dir === dirname(st.path)) return "already here";
  if (st.isDir && (dir === st.path || dir.startsWith(`${st.path}/`))) return "inside itself";
  return null;
}

export interface MoveDialogProps {
  state: MoveState | null;
  setState: Dispatch<SetStateAction<MoveState | null>>;
  /** every folder, root ("") first */
  allDirs: string[];
  onMove: (from: string, to: string, isDir: boolean) => void;
  onCloseAutoFocus: (e: Event) => void;
}

/** Filterable destination list; the current folder and the item itself are refused. */
export function MoveDialog({ state, setState, allDirs, onMove, onCloseAutoFocus }: MoveDialogProps) {
  return (
    <Dialog open={!!state} onOpenChange={(o) => !o && setState(null)}>
      <DialogContent className="sm:max-w-lg" onCloseAutoFocus={onCloseAutoFocus}>
        <DialogHeader>
          <DialogTitle>Move {state ? basename(state.path) : ""} to...</DialogTitle>
          <DialogDescription>Pick the destination folder. Links inside other documents are not updated.</DialogDescription>
        </DialogHeader>
        <Command className="rounded-lg border">
          <CommandInput placeholder="Search folders..." />
          <CommandList className="max-h-72">
            <CommandEmpty>No matching folder.</CommandEmpty>
            {allDirs.map((d) => {
              const bad = moveInvalid(state, d);
              return (
                <CommandItem
                  key={d || "/"}
                  value={d || "/ (root)"}
                  disabled={!!bad}
                  data-checked={state?.target === d}
                  onSelect={() => setState((s) => (s ? { ...s, target: d } : s))}
                >
                  <FolderIcon className="text-muted-foreground" />
                  <span className="min-w-0 flex-1 truncate font-mono text-xs">{d || "/ (root)"}</span>
                  {bad ? <span className="text-[10px] text-muted-foreground">{bad}</span> : null}
                </CommandItem>
              );
            })}
          </CommandList>
        </Command>
        <DialogFooter>
          <Button variant="outline" onClick={() => setState(null)}>
            Cancel
          </Button>
          <Button
            disabled={!state || state.target === null || !!moveInvalid(state, state.target)}
            onClick={() => {
              const st = state;
              if (!st || st.target === null) return;
              setState(null);
              onMove(st.path, join(st.target, basename(st.path)), st.isDir);
            }}
          >
            Move{state?.target !== null && state?.target !== undefined ? ` to ${state.target || "root"}` : ""}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
