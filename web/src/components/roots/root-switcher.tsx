"use client";

import { FolderIcon, FolderOpenIcon, FolderSearchIcon, SettingsIcon, XIcon } from "lucide-react";
import { TooltipButton } from "@/components/common/tooltip-button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useMenuPick, useRootActions, type RootActionOpts } from "@/hooks/roots/use-root-actions";
import { folderName } from "@/lib/roots/folder-name";
import { COMMON_MESSAGES } from "@/lib/messages/common";

/** Always-mounted listener for the desktop menu's Open Folder... in the shell: the sidebar (and its
 * RootSwitcher) is an unmounted sheet on narrow windows. Exactly one per page (NoRootView has its own). */
export function MenuFolderPick(opts: RootActionOpts) {
  useMenuPick(useRootActions(opts).pick);
  return null;
}

/** Folder switcher next to the root name in the sidebar header. */
export function RootSwitcher({ rootPath, ...opts }: RootActionOpts & { rootPath: string | null }) {
  const { info, load, picking, busy, pick, switchTo, forget } = useRootActions(opts);
  const current = info?.current ?? rootPath;
  const recent = (info?.recent ?? []).filter((p) => p !== current);
  return (
    <DropdownMenu onOpenChange={(o) => o && void load()}>
      <TooltipButton label="Folder settings" trigger={DropdownMenuTrigger} disabled={picking}>
        <SettingsIcon />
      </TooltipButton>
      <DropdownMenuContent align="start" className="w-80 max-w-[calc(100vw-2rem)]">
        <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">Current folder</DropdownMenuLabel>
        <div className="flex items-center gap-1.5 px-1.5 pb-1.5 text-sm" title={current ?? undefined}>
          <FolderOpenIcon className="size-4 shrink-0 text-muted-foreground" />
          <span className="min-w-0 truncate font-mono text-xs" dir="rtl">
            {/* rtl keeps the end of a long path visible; the bdi stops it reordering */}
            <bdi>{current ?? "none"}</bdi>
          </span>
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">Recent folders</DropdownMenuLabel>
        {!info ? (
          <div className="px-1.5 py-1 text-xs text-muted-foreground">{COMMON_MESSAGES.loading}</div>
        ) : recent.length === 0 ? (
          <div className="px-1.5 py-1 text-xs text-muted-foreground">No other recent folders.</div>
        ) : (
          recent.map((p) => (
            // The remove button is a sibling of the item, not a child: Radix MenuItem turns a
            // pointerup it did not see the pointerdown for into a click (= select = switch).
            <div key={p} className="group/recent relative flex items-center">
              <DropdownMenuItem
                title={p}
                disabled={busy || picking}
                className="min-w-0 flex-1 pr-7"
                onSelect={() => void switchTo(p)}
                onKeyDown={(e) => {
                  if (e.key === "Delete" || e.key === "Backspace") {
                    e.preventDefault();
                    void forget(p);
                  }
                }}
              >
                <FolderIcon className="text-muted-foreground" />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate">{folderName(p)}</span>
                  <span className="truncate text-xs text-muted-foreground">{p}</span>
                </span>
              </DropdownMenuItem>
              <button
                type="button"
                tabIndex={-1}
                disabled={busy || picking}
                aria-label={`Remove ${folderName(p)} from recent folders`}
                title="Remove from recent folders"
                className="absolute right-1.5 rounded p-0.5 text-muted-foreground opacity-0 group-hover/recent:opacity-100 group-focus-within/recent:opacity-100 hover:bg-muted hover:text-foreground disabled:pointer-events-none"
                onClick={() => void forget(p)}
              >
                <XIcon className="size-3.5" />
              </button>
            </div>
          ))
        )}
        {info?.picker_available ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem disabled={picking || busy} onSelect={() => void pick()}>
              <FolderSearchIcon /> {picking ? "Waiting for the folder dialog..." : "Choose folder..."}
            </DropdownMenuItem>
          </>
        ) : info ? (
          <div className="px-1.5 pt-2 pb-1 text-xs text-muted-foreground">
            No folder dialog on this system; start the viewer with <code>--root</code> to add folders.
          </div>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
