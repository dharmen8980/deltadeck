"use client";

import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { ClockIcon } from "lucide-react";
import { useEditOps } from "@/components/editor/edit-context";
import { Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarMenu } from "@/components/ui/sidebar";
import { SidebarEdge } from "@/components/resize-handle";
import { WhatsNewPanel } from "@/components/changes/whats-new-panel";
import { useHidingCtx } from "@/components/hiding/hide-menu";
import { ACTIVE_CLASS, DROP_CLASS } from "@/components/tree/classes";
import { DirChildren, type TreeCtx } from "@/components/tree/dir-item";
import { FolderMenu } from "@/components/tree/tree-context-menus";
import { FileListGroup, TrashFooter, TreeSkeleton, WhatsNewEntry } from "@/components/tree/tree-sections";
import { TreeToolbar } from "@/components/tree/tree-toolbar";
import { useTreeDrop } from "@/hooks/tree/use-tree-drop";
import { useTreeFeed } from "@/hooks/tree/use-tree-feed";
import { useTreeFilters } from "@/hooks/tree/use-tree-filters";
import type { FileEntry, FileKind, TreeResponse } from "@/lib/api";
import { formatRelative, pluralSuffix } from "@/lib/files/format";
import { dirname } from "@/lib/files/paths";
import type { DirNode, SortMode } from "@/lib/files/tree";
import { cn } from "@/lib/utils";

export interface FileTreeProps {
  tree: TreeResponse | null;
  root: DirNode | null;
  loading: boolean;
  error: string | null;
  rootName: string;
  /** full root path, shown as the name's tooltip */
  rootPath?: string | null;
  /** folder switcher rendered next to the root name */
  rootSwitcher?: ReactNode;
  sort: SortMode;
  onSortChange: (s: SortMode) => void;
  /** file kinds to show; empty shows everything */
  kinds: FileKind[];
  onKindsChange: (k: FileKind[]) => void;
  filter: string;
  onFilterChange: (s: string) => void;
  expanded: Set<string>;
  onToggle: (path: string, open: boolean) => void;
  activePath: string;
  onOpen: (path: string) => void;
  /** files changed since they were last viewed (all of them, the open file included) */
  changed: ReadonlySet<string>;
  /** the change history is available (kept by the server) */
  changesEnabled: boolean;
  /** show only files changed since viewed */
  changedOnly: boolean;
  onChangedOnlyChange: (on: boolean) => void;
  onMarkAllSeen: () => void;
  /** forget the folder's whole history; false if it failed */
  onClearHistory: () => Promise<boolean>;
  /** open a file showing its changes since the last commit (Uncommitted list) */
  onOpenGit: (path: string) => void;
  /** right-click Hide (read-only mode too): the folder whose hidden-file settings can be changed, or null */
  hidingRoot: string | null;
}

const notActive = () => false;
const folderHint = (f: FileEntry) => dirname(f.path) || undefined;
const mtimeHint = (f: FileEntry) => formatRelative(f.mtime);

export function FileTree(props: FileTreeProps) {
  const { tree, loading, error, sort, filter, kinds, expanded, activePath, onToggle, onOpen, changed } = props;
  const changedOnly = props.changesEnabled && props.changedOnly;
  const feed = useTreeFeed(tree, props.onOpenGit, changed.size);
  const { kindSet, changedDirs, root, kindCounts, recent, filtered } = useTreeFilters({
    tree,
    root: props.root,
    kinds,
    changedOnly,
    changed,
    activePath,
    filter,
  });
  const contentRef = useRef<HTMLDivElement>(null);
  const ops = useEditOps();
  const dropHandlers = useTreeDrop(ops, expanded, onToggle);
  const hiding = useHidingCtx(props.hidingRoot);
  const ctx = useMemo<TreeCtx>(
    () => ({ sort, expanded, activePath, onToggle, onOpen, ops, changed, changedDirs, changedOnly, hiding }),
    [sort, expanded, activePath, onToggle, onOpen, ops, changed, changedDirs, changedOnly, hiding],
  );
  const rows = { onOpen, ops, hiding, changed };

  // Keep the open file visible in the tree.
  useEffect(() => {
    if (!activePath) return;
    const id = requestAnimationFrame(() => {
      const el = contentRef.current?.querySelector<HTMLElement>(
        `[data-tree-main] [data-path="${CSS.escape(activePath)}"]`,
      );
      el?.scrollIntoView({ block: "nearest" });
    });
    return () => cancelAnimationFrame(id);
  }, [activePath, expanded, root]);

  return (
    <Sidebar className="no-print">
      <TreeToolbar
        rootName={props.rootName}
        rootPath={props.rootPath}
        rootSwitcher={props.rootSwitcher}
        onOpen={onOpen}
        sort={sort}
        onSortChange={props.onSortChange}
        filter={filter}
        onFilterChange={props.onFilterChange}
        filterHidden={feed.show}
        kinds={kinds}
        kindSet={kindSet}
        kindCounts={kindCounts}
        onKindsChange={props.onKindsChange}
        changesEnabled={props.changesEnabled}
        changedOnly={changedOnly}
        onChangedOnlyChange={props.onChangedOnlyChange}
        changedCount={changed.size}
        onMarkAllSeen={props.onMarkAllSeen}
        onClearHistory={props.onClearHistory}
      />
      <SidebarContent ref={contentRef}>
        {error && !tree ? (
          <div className="m-3 rounded-md border border-destructive/40 bg-destructive/5 p-3 text-xs text-destructive">
            Could not load the file tree: {error}
          </div>
        ) : null}
        {loading && !tree ? <TreeSkeleton /> : null}

        {feed.show ? (
          <WhatsNewPanel
            sources={feed.sources}
            activePath={activePath}
            activeClassName={ACTIVE_CLASS}
            onOpen={onOpen}
            onClose={() => feed.setOpen(false)}
          />
        ) : filtered ? (
          <FileListGroup
            {...rows}
            label={`${filtered.length} match${pluralSuffix(filtered.length, "es")}`}
            files={filtered}
            isActive={(f) => f.path === activePath}
            hint={folderHint}
          />
        ) : (
          <>
            {feed.sources.length && tree ? (
              <WhatsNewEntry count={feed.count} hasChanges={feed.hasChanges} hasGit={feed.hasGit} onClick={() => feed.setOpen(true)} />
            ) : null}
            {recent.length ? (
              <FileListGroup
                {...rows}
                label={
                  <>
                    <ClockIcon /> Recently changed
                  </>
                }
                labelClassName="gap-1.5"
                files={recent}
                isActive={notActive}
                hint={mtimeHint}
              />
            ) : null}
            {root ? (
              <SidebarGroup data-tree-main className={ops ? cn("rounded-md", DROP_CLASS) : undefined} {...dropHandlers}>
                {ops ? (
                  <FolderMenu ops={ops} path="">
                    <SidebarGroupLabel>Files</SidebarGroupLabel>
                  </FolderMenu>
                ) : (
                  <SidebarGroupLabel>Files</SidebarGroupLabel>
                )}
                <SidebarGroupContent>
                  <SidebarMenu className="gap-0.5">
                    {changedOnly && root.fileCount === 0 ? (
                      <li className="px-2 py-1 text-xs text-muted-foreground italic">
                        No files changed since you last viewed them.
                      </li>
                    ) : (
                      <DirChildren node={root} ctx={ctx} />
                    )}
                  </SidebarMenu>
                </SidebarGroupContent>
              </SidebarGroup>
            ) : null}
          </>
        )}
      </SidebarContent>
      {ops ? <TrashFooter ops={ops} /> : null}
      <SidebarEdge />
    </Sidebar>
  );
}
