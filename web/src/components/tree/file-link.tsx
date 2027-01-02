"use client";

import type { PointerEvent } from "react";
import { AppLink } from "@/components/common/app-link";
import { SidebarMenuButton, SidebarMenuItem } from "@/components/ui/sidebar";
import type { EditOps } from "@/components/editor/edit-context";
import type { HidingCtx } from "@/components/hiding/hide-menu";
import { FileKindIcon } from "@/components/file-icon";
import { ACTIVE_CLASS, DROP_CLASS } from "@/components/tree/classes";
import { RowMenu } from "@/components/tree/tree-context-menus";
import { startRowDrag } from "@/hooks/tree/use-tree-drop";
import type { FileEntry } from "@/lib/api";
import { HOVER_DWELL_MS } from "@/lib/files/constants";
import { cancelPrefetch, prefetchFile } from "@/lib/files/file-cache";
import { IGNORED_CLASS, IGNORED_NOTE } from "@/lib/files/tree";
import { TREE_MESSAGES } from "@/lib/messages/tree";
import { cn } from "@/lib/utils";

// Prefetch the file under the pointer (after a short dwell, so sweeping across the tree loads
// nothing), and on press or keyboard focus. Navigation still happens on click: rows are draggable.
let hoverTimer: ReturnType<typeof setTimeout> | null = null;
const prefetchHandlers = (file: FileEntry) => ({
  onPointerEnter: (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    if (hoverTimer) clearTimeout(hoverTimer);
    hoverTimer = setTimeout(() => prefetchFile(file), HOVER_DWELL_MS);
  },
  onPointerLeave: () => {
    if (hoverTimer) clearTimeout(hoverTimer);
    hoverTimer = null;
    cancelPrefetch(file.path); // a viewer that opened it meanwhile keeps its request
  },
  onPointerDown: (e: PointerEvent) => {
    if (e.button === 0) prefetchFile(file, true);
  },
  onFocus: () => prefetchFile(file),
});

/** A file row: opens the file on click, prefetches it on hover, drags (editing), and has the row menu. */
export function FileLink({
  file,
  active,
  onOpen,
  hint,
  ops,
  hiding = null,
  changed = false,
}: {
  file: FileEntry;
  active: boolean;
  onOpen: (path: string) => void;
  hint?: string;
  ops: EditOps | null;
  hiding?: HidingCtx | null;
  /** changed since the user last viewed it */
  changed?: boolean;
}) {
  const title =
    (changed
      ? `${file.path} · ${TREE_MESSAGES.changedSinceViewed}${active ? " (counts as seen when you leave it)" : ""}`
      : file.path) + (file.ignored ? ` · ${IGNORED_NOTE}` : "");
  return (
    <SidebarMenuItem>
      <RowMenu ops={ops} hiding={hiding} path={file.path} isDir={false}>
        <SidebarMenuButton
          asChild
          size="sm"
          isActive={active}
          data-path={file.path}
          className={cn("h-auto min-h-7 py-1", ACTIVE_CLASS, ops && DROP_CLASS, file.ignored && IGNORED_CLASS)}
        >
          <AppLink
            path={file.path}
            title={title}
            onOpen={() => onOpen(file.path)}
            onDragStart={ops ? (e) => startRowDrag(e, file.path, false) : undefined}
            {...prefetchHandlers(file)}
          >
            <FileKindIcon kind={file.kind} className="text-muted-foreground" />
            <span className="min-w-0 flex-1 truncate">{file.name}</span>
            {changed ? (
              <>
                {/* The open file: a ring until it counts as seen (on leave or Mark as seen). */}
                <span
                  className={cn(
                    "size-2 shrink-0 rounded-full",
                    active ? "border-2 border-sky-500 dark:border-sky-400" : "bg-sky-500 dark:bg-sky-400",
                  )}
                  aria-hidden
                />
                <span className="sr-only">{TREE_MESSAGES.changedSinceViewed}</span>
              </>
            ) : null}
            {hint ? <span className="ml-1 shrink-0 text-[10px] text-muted-foreground">{hint}</span> : null}
          </AppLink>
        </SidebarMenuButton>
      </RowMenu>
    </SidebarMenuItem>
  );
}
