"use client";

import { HiddenFilesButton } from "@/components/hiding/hidden-files-button";
import { RootSwitcher } from "@/components/roots/root-switcher";
import { FileTree } from "@/components/tree/file-tree";
import type { ChangeTracker } from "@/hooks/changes/use-change-tracker";
import type { SidebarState } from "@/hooks/shell/use-sidebar-state";
import type { AppConfig, TreeResponse } from "@/lib/api";
import type { DirNode } from "@/lib/files/tree";

const EMPTY_SET: ReadonlySet<string> = new Set();

export interface ShellSidebarProps {
  tree: TreeResponse | null;
  viewTree: TreeResponse | null;
  root: DirNode | null;
  loading: boolean;
  error: string | null;
  rootName: string;
  config: AppConfig | null;
  hidingRoot: string | null;
  state: SidebarState;
  activePath: string;
  changes: ChangeTracker;
  onOpen: (path: string) => void;
  onOpenGit: (path: string) => void;
  confirmLeave: () => boolean;
  onLeave: () => void;
}

/** The file tree with its header buttons (hidden files, folder switcher). */
export function ShellSidebar({
  tree,
  viewTree,
  root,
  loading,
  error,
  rootName,
  config,
  hidingRoot,
  state,
  activePath,
  changes,
  onOpen,
  onOpenGit,
  confirmLeave,
  onLeave,
}: ShellSidebarProps) {
  return (
    <FileTree
      tree={viewTree}
      root={root}
      loading={loading}
      error={error}
      rootName={rootName}
      rootPath={config?.root_path}
      rootSwitcher={
        <>
          {hidingRoot ? (
            <HiddenFilesButton root={hidingRoot} count={tree?.hidden_count ?? 0} onOpen={onOpen} />
          ) : null}
          {config?.root_switch_enabled ? (
            <RootSwitcher rootPath={config.root_path ?? null} beforeSwitch={confirmLeave} onLeave={onLeave} />
          ) : null}
        </>
      }
      sort={state.sort}
      onSortChange={state.changeSort}
      kinds={state.kinds}
      onKindsChange={state.changeKinds}
      filter={state.filter}
      onFilterChange={state.setFilter}
      expanded={state.expanded}
      onToggle={state.onToggle}
      activePath={activePath}
      onOpen={onOpen}
      changed={changes.enabled ? changes.changed : EMPTY_SET}
      changesEnabled={changes.enabled}
      changedOnly={state.changedOnly}
      onChangedOnlyChange={state.changeChangedOnly}
      onMarkAllSeen={changes.markAllSeen}
      onClearHistory={changes.clearHistory}
      onOpenGit={onOpenGit}
      hidingRoot={hidingRoot && config?.hiding_enabled !== false ? hidingRoot : null}
    />
  );
}
