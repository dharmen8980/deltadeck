"use client";

import type { ReactNode } from "react";
import { SparklesIcon, Trash2Icon } from "lucide-react";
import {
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSkeleton,
} from "@/components/ui/sidebar";
import type { EditOps } from "@/components/editor/edit-context";
import type { HidingCtx } from "@/components/hiding/hide-menu";
import { FileLink } from "@/components/tree/file-link";
import type { FileEntry } from "@/lib/api";
import { TREE_SKELETON_ROWS } from "@/lib/files/constants";

/** A flat list of file rows under a label (the name filter's matches, Recently changed). */
export function FileListGroup({
  label,
  labelClassName,
  files,
  isActive,
  hint,
  onOpen,
  ops,
  hiding,
  changed,
}: {
  label: ReactNode;
  labelClassName?: string;
  files: FileEntry[];
  isActive: (f: FileEntry) => boolean;
  hint: (f: FileEntry) => string | undefined;
  onOpen: (path: string) => void;
  ops: EditOps | null;
  hiding: HidingCtx | null;
  changed: ReadonlySet<string>;
}) {
  return (
    <SidebarGroup>
      <SidebarGroupLabel className={labelClassName}>{label}</SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu className="gap-0.5">
          {files.map((f) => (
            <FileLink
              key={f.path}
              file={f}
              active={isActive(f)}
              onOpen={onOpen}
              hint={hint(f)}
              ops={ops}
              hiding={hiding}
              changed={changed.has(f.path)}
            />
          ))}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );
}

/** The entry that opens What's new (w), with its count. */
export function WhatsNewEntry({ count, hasChanges, hasGit, onClick }: { count: number; hasChanges: boolean; hasGit: boolean; onClick: () => void }) {
  return (
    <SidebarGroup className="pb-0">
      <SidebarMenu>
        <SidebarMenuItem>
          <SidebarMenuButton
            size="sm"
            onClick={onClick}
            title={
              hasChanges
                ? `Files changed since you last viewed them${hasGit ? ", and uncommitted files" : ""} (w)`
                : "Files with uncommitted changes (w)"
            }
          >
            <SparklesIcon className="text-sky-600 dark:text-sky-400" />
            <span>What&apos;s new</span>
          </SidebarMenuButton>
          {count ? <SidebarMenuBadge className="text-sky-700 dark:text-sky-300">{count.toLocaleString()}</SidebarMenuBadge> : null}
        </SidebarMenuItem>
      </SidebarMenu>
    </SidebarGroup>
  );
}

/** Skeleton rows while the tree loads. */
export function TreeSkeleton() {
  return (
    <SidebarGroup>
      <SidebarMenu>
        {Array.from({ length: TREE_SKELETON_ROWS }).map((_, i) => (
          <SidebarMenuItem key={i}>
            <SidebarMenuSkeleton showIcon />
          </SidebarMenuItem>
        ))}
      </SidebarMenu>
    </SidebarGroup>
  );
}

/** The footer entry that opens Trash and activity (editing only). */
export function TrashFooter({ ops }: { ops: EditOps }) {
  return (
    <SidebarFooter className="border-t p-2">
      <SidebarMenu>
        <SidebarMenuItem>
          <SidebarMenuButton size="sm" onClick={() => ops.openTrash()}>
            <Trash2Icon className="text-muted-foreground" />
            <span>Trash and activity</span>
          </SidebarMenuButton>
        </SidebarMenuItem>
      </SidebarMenu>
    </SidebarFooter>
  );
}
