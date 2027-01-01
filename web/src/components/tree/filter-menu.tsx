"use client";

import { useState } from "react";
import { CheckCheckIcon, EraserIcon, FunnelIcon, HistoryIcon, XIcon } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { TooltipButton } from "@/components/common/tooltip-button";
import { FileKindIcon } from "@/components/file-icon";
import { ClearHistoryDialog } from "@/components/tree/clear-history-dialog";
import type { FileKind } from "@/lib/api";
import { filterLabel, KIND_LABELS } from "@/lib/files/tree-filter";
import { TREE_MESSAGES } from "@/lib/messages/tree";

export interface FilterMenuProps {
  /** file kinds to show; empty shows everything */
  kinds: FileKind[];
  kindSet: ReadonlySet<FileKind>;
  /** files per kind in the whole tree */
  kindCounts: ReadonlyMap<FileKind, number>;
  onKindsChange: (k: FileKind[]) => void;
  /** the change history is available (kept by the server) */
  changesEnabled: boolean;
  changedOnly: boolean;
  onChangedOnlyChange: (on: boolean) => void;
  changedCount: number;
  onMarkAllSeen: () => void;
  onClearHistory: () => Promise<boolean>;
}

/** The filter button and its menu: file types, then Changes (changed only, mark all seen, clear history). */
export function FilterMenu({ kinds, kindSet, kindCounts, changedOnly, changedCount, ...props }: FilterMenuProps) {
  const [confirmClear, setConfirmClear] = useState(false);
  const activeFilters = kinds.length + (changedOnly ? 1 : 0);
  return (
    <>
      <DropdownMenu>
        <TooltipButton
          label={TREE_MESSAGES.filterFiles}
          tip={filterLabel(kinds.length, changedOnly)}
          trigger={DropdownMenuTrigger}
          variant={activeFilters ? "secondary" : "ghost"}
          className="relative"
        >
          <FunnelIcon />
          {activeFilters ? (
            <span className="absolute -top-0.5 -right-0.5 flex size-3.5 items-center justify-center rounded-full bg-primary text-[9px] text-primary-foreground">
              {activeFilters}
            </span>
          ) : null}
        </TooltipButton>
        <DropdownMenuContent align="end" className="min-w-56">
          <DropdownMenuLabel>File types</DropdownMenuLabel>
          {KIND_LABELS.filter(([k]) => kindCounts.has(k) || kindSet.has(k)).map(([k, label]) => (
            <DropdownMenuCheckboxItem
              key={k}
              checked={kindSet.has(k)}
              onSelect={(e) => e.preventDefault()}
              onCheckedChange={(on) => props.onKindsChange(on ? [...kinds, k] : kinds.filter((x) => x !== k))}
            >
              <FileKindIcon kind={k} className="text-muted-foreground" />
              <span className="flex-1">{label}</span>
              <span className="text-xs text-muted-foreground">{kindCounts.get(k) ?? 0}</span>
            </DropdownMenuCheckboxItem>
          ))}
          <DropdownMenuSeparator />
          {props.changesEnabled ? (
            <>
              <DropdownMenuLabel className="flex items-center gap-1.5">
                <HistoryIcon className="size-3.5" /> Changes
              </DropdownMenuLabel>
              <DropdownMenuCheckboxItem
                checked={changedOnly}
                onSelect={(e) => e.preventDefault()}
                onCheckedChange={(on) => props.onChangedOnlyChange(on === true)}
              >
                <span className="flex-1 whitespace-nowrap">Changed since viewed</span>
                <span className="size-2 shrink-0 rounded-full bg-sky-500 dark:bg-sky-400" aria-hidden />
                <span className="text-xs text-muted-foreground">{changedCount}</span>
              </DropdownMenuCheckboxItem>
              <DropdownMenuItem disabled={!changedCount} onSelect={() => props.onMarkAllSeen()}>
                <CheckCheckIcon /> Mark all as seen
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setConfirmClear(true)}>
                <EraserIcon /> Clear history…
              </DropdownMenuItem>
            </>
          ) : null}
          <DropdownMenuSeparator />
          <DropdownMenuItem disabled={!kinds.length} onSelect={() => props.onKindsChange([])}>
            <XIcon /> Show all types
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {props.changesEnabled ? (
        <ClearHistoryDialog open={confirmClear} onOpenChange={setConfirmClear} onClear={props.onClearHistory} />
      ) : null}
    </>
  );
}
