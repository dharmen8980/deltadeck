"use client";

import { memo } from "react";
import { ChevronRightIcon, FolderIcon, FolderOpenIcon } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { SidebarMenuButton, SidebarMenuItem, SidebarMenuSub } from "@/components/ui/sidebar";
import type { EditOps } from "@/components/editor/edit-context";
import type { HidingCtx } from "@/components/hiding/hide-menu";
import { DROP_CLASS } from "@/components/tree/classes";
import { FileLink } from "@/components/tree/file-link";
import { RowMenu } from "@/components/tree/tree-context-menus";
import { startRowDrag } from "@/hooks/tree/use-tree-drop";
import { pluralSuffix } from "@/lib/files/format";
import { IGNORED_CLASS, IGNORED_NOTE, sortDirs, sortFiles, type DirNode, type SortMode } from "@/lib/files/tree";
import { cn } from "@/lib/utils";

export interface TreeCtx {
  sort: SortMode;
  expanded: Set<string>;
  activePath: string;
  onToggle: (path: string, open: boolean) => void;
  onOpen: (path: string) => void;
  /** file-management actions; null when editing is disabled */
  ops: EditOps | null;
  /** files changed since they were last viewed (the open file included: it is seen when left) */
  changed: ReadonlySet<string>;
  /** folders containing such files -> how many */
  changedDirs: ReadonlyMap<string, number>;
  /** "Changed since viewed" filter on: folder counts are changed counts */
  changedOnly: boolean;
  /** right-click Hide (read-only mode too); null when the folder's hidden-file settings are off */
  hiding: HidingCtx | null;
}

/** A folder row (open or closed), with its children when open. */
const DirItem = memo(function DirItem({ node, ctx }: { node: DirNode; ctx: TreeCtx }) {
  const open = ctx.expanded.has(node.path);
  const nChanged = ctx.changedDirs.get(node.path) ?? 0;
  const changedLabel = `${nChanged} changed file${pluralSuffix(nChanged)}`;
  const title =
    (nChanged ? `${node.path} · ${changedLabel} since you last viewed them` : node.path) +
    (node.ignored ? ` · ${IGNORED_NOTE}` : "");
  const FolderGlyph = open ? FolderOpenIcon : FolderIcon;
  return (
    <Collapsible asChild open={open} onOpenChange={(o) => ctx.onToggle(node.path, o)}>
      <SidebarMenuItem>
        <RowMenu ops={ctx.ops} hiding={ctx.hiding} path={node.path} isDir>
          <CollapsibleTrigger asChild>
            <SidebarMenuButton
              size="sm"
              data-dir={node.path}
              title={title}
              className={cn("h-7", ctx.ops && DROP_CLASS, node.ignored && IGNORED_CLASS)}
              draggable={ctx.ops ? true : undefined}
              onDragStart={ctx.ops ? (e) => startRowDrag(e, node.path, true) : undefined}
            >
              <ChevronRightIcon className={cn("transition-transform", open && "rotate-90")} />
              {/* The change dot sits on the folder icon, away from the file count. */}
              <span className="relative flex shrink-0">
                <FolderGlyph className="size-4 text-muted-foreground" />
                {nChanged ? (
                  <span
                    className="absolute -top-0.5 -right-0.5 size-2 rounded-full bg-sky-500 ring-2 ring-sidebar dark:bg-sky-400"
                    aria-hidden
                  />
                ) : null}
              </span>
              <span className="min-w-0 flex-1 truncate">{node.name}</span>
              {nChanged ? <span className="sr-only">{changedLabel}</span> : null}
              <span className={cn("text-[10px]", ctx.changedOnly ? "text-sky-700 dark:text-sky-300" : "text-muted-foreground")}>
                {ctx.changedOnly ? nChanged : node.fileCount}
              </span>
            </SidebarMenuButton>
          </CollapsibleTrigger>
        </RowMenu>
        <CollapsibleContent>
          <SidebarMenuSub className="mr-0 ml-3 gap-0.5 pr-0 pl-1.5">
            <DirChildren node={node} ctx={ctx} />
          </SidebarMenuSub>
        </CollapsibleContent>
      </SidebarMenuItem>
    </Collapsible>
  );
});

/** A folder's subfolders then files, in the sort order ("empty" when it has none). */
export function DirChildren({ node, ctx }: { node: DirNode; ctx: TreeCtx }) {
  const dirs = sortDirs(node.dirs, ctx.sort);
  const files = sortFiles(node.files, ctx.sort);
  return (
    <>
      {dirs.map((d) => (
        <DirItem key={d.path} node={d} ctx={ctx} />
      ))}
      {files.map((f) => (
        <FileLink
          key={f.path}
          file={f}
          active={f.path === ctx.activePath}
          onOpen={ctx.onOpen}
          ops={ctx.ops}
          hiding={ctx.hiding}
          changed={ctx.changed.has(f.path)}
        />
      ))}
      {dirs.length === 0 && files.length === 0 ? (
        <li className="px-2 py-1 text-xs text-muted-foreground italic">empty</li>
      ) : null}
    </>
  );
}
