"use client";

import type { HistoryVersion } from "@/lib/edit/edit-api";
import { formatBytes, formatWhen } from "@/lib/files/format";
import { cn } from "@/lib/utils";

/** The history sheet's versions, newest first, as a listbox. */
export function VersionList({ versions, selected, onSelect }: { versions: HistoryVersion[]; selected: string | null; onSelect: (id: string) => void }) {
  return (
    <ul className="p-1" role="listbox" aria-label="Versions">
      {versions.map((v) => (
        <li key={v.id}>
          <button
            type="button"
            role="option"
            aria-selected={v.id === selected}
            onClick={() => onSelect(v.id)}
            className={cn(
              "w-full rounded-md px-2 py-1.5 text-left text-xs hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring",
              v.id === selected && "bg-muted",
            )}
          >
            <div className="font-medium">{formatWhen(v.saved_at)}</div>
            <div className="text-muted-foreground">
              {formatBytes(v.size)}
              {v.reason ? ` · ${v.reason}` : ""}
            </div>
          </button>
        </li>
      ))}
    </ul>
  );
}
