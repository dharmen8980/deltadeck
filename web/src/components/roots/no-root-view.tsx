"use client";

import { useEffect } from "react";
import { FolderIcon, FolderSearchIcon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useMenuPick, useRootActions } from "@/hooks/roots/use-root-actions";
import { folderName } from "@/lib/roots/folder-name";
import { cn } from "@/lib/utils";

/** Shown instead of the tree and content when the server has no folder selected. */
export function NoRootView({ switchEnabled }: { switchEnabled: boolean }) {
  const { info, load, picking, busy, pick, switchTo, forget } = useRootActions();
  useMenuPick(pick);
  useEffect(() => {
    if (switchEnabled) void load();
  }, [switchEnabled, load]);
  const recent = info?.recent ?? [];
  return (
    <div className="flex min-h-svh items-center justify-center p-6">
      <div className="w-full max-w-md space-y-6 text-center">
        <div className="space-y-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.svg" alt="DeltaDeck" width={48} height={48} className="mx-auto" />
          <h1 className="text-xl font-semibold">No folder selected</h1>
          <p className="text-sm text-muted-foreground">
            {!switchEnabled
              ? "Restart the viewer with --root <folder> to choose what to view."
              : info && !info.picker_available
                ? "There is no folder dialog on this system. Open a recent folder or restart the viewer with --root <folder>."
                : "Choose a folder on this computer to browse its documents."}
          </p>
        </div>
        {switchEnabled && info?.picker_available ? (
          <Button onClick={() => void pick()} disabled={picking || busy}>
            <FolderSearchIcon /> {picking ? "Waiting for the folder dialog..." : "Choose folder..."}
          </Button>
        ) : null}
        {picking ? (
          <p className="text-xs text-muted-foreground">The dialog may have opened behind this browser window.</p>
        ) : null}
        {recent.length ? (
          <div className="space-y-2 text-left">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Recent folders</h2>
            <ul className="divide-y rounded-lg border">
              {recent.map((p) => (
                <li key={p} className="group/recent flex items-center gap-1 pr-1">
                  <button
                    type="button"
                    title={p}
                    disabled={busy || picking}
                    onClick={() => void switchTo(p)}
                    className={cn(
                      "flex min-w-0 flex-1 items-center gap-2 rounded-md px-3 py-2 text-left text-sm outline-none",
                      "hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50",
                    )}
                  >
                    <FolderIcon className="size-4 shrink-0 text-muted-foreground" />
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate">{folderName(p)}</span>
                      <span className="truncate text-xs text-muted-foreground">{p}</span>
                    </span>
                  </button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Remove ${folderName(p)} from recent folders`}
                    title="Remove from recent folders"
                    onClick={() => void forget(p)}
                  >
                    <XIcon />
                  </Button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </div>
  );
}
