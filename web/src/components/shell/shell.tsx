"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FileOpsProvider } from "@/components/editor/file-ops/file-ops-provider";
import { FileHeader } from "@/components/header/file-header";
import { FindController } from "@/components/find/find-controller";
import { FolderView } from "@/components/folder/folder-view";
import { HomeView } from "@/components/folder/home-view";
import { GitContext, useGitState } from "@/components/git/git-context";
import { MenuFolderPick } from "@/components/roots/root-switcher";
import { SearchDialog } from "@/components/search/search-dialog";
import { EditorSlot } from "@/components/shell/editor-slot";
import { FileView } from "@/components/shell/file-view";
import { MainArea } from "@/components/shell/main-area";
import { ShellSidebar } from "@/components/shell/shell-sidebar";
import { UnsavedDialog } from "@/components/shell/unsaved-dialog";
import { SidebarInset } from "@/components/ui/sidebar";
import { ViewerError, ViewerLoading } from "@/components/viewers/common";
import { ChangesContext, useChangeTracker } from "@/hooks/changes/use-change-tracker";
import { useConfigClients } from "@/hooks/shell/use-config-clients";
import { useEditSession } from "@/hooks/shell/use-edit-session";
import { useFileOpsCallbacks } from "@/hooks/shell/use-file-ops-callbacks";
import { useHidingSync, useViewTree } from "@/hooks/shell/use-hiding-sync";
import { useLiveEvents } from "@/hooks/shell/use-live-events";
import { useOpenFile } from "@/hooks/shell/use-open-file";
import { useShellNavigation } from "@/hooks/shell/use-shell-navigation";
import { useAppShortcuts, useSearchHotkey } from "@/hooks/shell/use-shortcuts";
import { useSidebarState } from "@/hooks/shell/use-sidebar-state";
import { usePendingEdit, useStartEdit } from "@/hooks/shell/use-start-edit";
import { useUnsavedGuard } from "@/hooks/shell/use-unsaved-guard";
import { useTree } from "@/hooks/tree/use-tree";
import { useRoute } from "@/hooks/use-route";
import type { AppConfig } from "@/lib/api";
import { editMaxBytes } from "@/lib/edit/edit-api";
import { folderOf } from "@/lib/files/paths";
import { findDir, topLevelDirs } from "@/lib/files/tree";
import { warmHighlighter } from "@/lib/highlight";
import { gitHeaderFor } from "@/lib/shell/git-header";

/** The app once the config has loaded: sidebar, header, the open file or folder, search and the editor. */
export function Shell({ initialConfig }: { initialConfig: AppConfig | null }) {
  const route = useRoute();
  const { tree, loading, error, refresh } = useTree();
  const [config, setConfig] = useState<AppConfig | null>(initialConfig);
  const sidebarState = useSidebarState(route.path);
  const { setFilter, setExpanded } = sidebarState;
  const [searchOpen, setSearchOpen] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const bumpReload = useCallback(() => setReloadKey((k) => k + 1), []);
  // ---------- "changed since you last looked" (history kept by the server) ----------
  const changes = useChangeTracker(config?.seen_enabled ? config.root_path : null, tree);
  // ---------- read-only git views (uncommitted changes, last commit, blame) ----------
  const git = useGitState(Boolean(config?.git_enabled), tree?.version);
  // ---------- editing (tier 3, only when the server says so) ----------
  const editEnabled = Boolean(config?.edit_enabled && config.edit_token);
  const editMax = editMaxBytes(config);
  const { flushPending, expectOwnWrite } = changes;
  const session = useEditSession({ expectOwnWrite, bumpReload });
  const { edit, dirty, setDirty, editorRef, requestExit } = session;
  const pathRef = useRef(route.path);
  const hashRef = useRef(route.hash);
  const configRef = useRef(config);
  useEffect(() => {
    pathRef.current = route.path;
    hashRef.current = route.hash;
    configRef.current = config;
  });

  // the common grammars load and compile at idle, so the first code opened highlights sooner
  useEffect(() => warmHighlighter(), []);

  useConfigClients(initialConfig, config, setConfig);

  const { hidingRoot, onHidingEvent } = useHidingSync(config);

  // Leaving a file (to another file, a folder or home) records the version that was on screen.
  // A route effect, not an unmount cleanup: StrictMode re-runs cleanups.
  useEffect(() => flushPending(route.path), [route.path, flushPending]);

  const { viewTree, root } = useViewTree(tree);
  const rootName = config?.root_name ?? "DeltaDeck";

  const { confirmLeave, onLeave, reloadIntoNewRoot } = useUnsavedGuard(session, route.path, config?.root_name);

  const setGitView = git?.setView;
  const { onOpen, onOpenGit, onFolder, onSearchSelect } = useShellNavigation({
    routePath: route.path,
    routeHl: route.hl,
    hashRef,
    setGitView,
    setFilter,
    setExpanded,
  });

  const { liveStatus, deletedPath } = useLiveEvents({
    refresh,
    bumpReload,
    changes,
    session,
    refs: { pathRef, hashRef, configRef },
    setConfig,
    onHidingEvent,
    reloadIntoNewRoot,
  });

  useSearchHotkey(setSearchOpen);

  const folders = useMemo(() => (tree ? topLevelDirs(tree.dirs) : []), [tree]);
  const dirNode = root && route.path ? findDir(root, route.path) : null;
  const isDir = Boolean(dirNode);
  const deleted = deletedPath !== null && deletedPath === route.path;
  const fileKey = route.path && tree && !isDir ? route.path : "";
  const revealEnabled = Boolean(config?.reveal_enabled);
  const { fileState, viewBump } = useOpenFile(fileKey, reloadKey, revealEnabled, tree);

  const { showEditor, startEdit, editAction } = useStartEdit({
    session,
    file: fileState.data,
    routePath: route.path,
    pathRef,
    editEnabled,
    editMax,
    deleted,
  });
  const desktop = Boolean(config?.desktop);
  useAppShortcuts({ edit: editAction, done: showEditor ? requestExit : undefined, desktop });

  usePendingEdit(session, route.path, fileState.data, startEdit);

  const fileOps = useFileOpsCallbacks({ session, changes, setExpanded, pathRef, hashRef });

  let body: React.ReactNode;
  if (showEditor && edit) {
    body = (
      <EditorSlot
        key={edit.session}
        path={edit.path}
        file={edit.file}
        handleRef={editorRef}
        onDirtyChange={setDirty}
        onExit={requestExit}
        // a protected .env file is never tracked: no seen record of what was saved
        onSaved={edit.file.hidden === "deny" ? undefined : fileOps.onSaved}
      />
    );
  } else if (!route.path) {
    body = error && !tree ? <ViewerError title="Cannot reach the viewer API" message={error} /> : (
      <HomeView tree={viewTree} root={root} rootName={rootName} onOpen={onOpen} />
    );
  } else if (dirNode) {
    body = <FolderView node={dirNode} sort={sidebarState.sort} onOpen={onOpen} />;
  } else if (!tree && loading) {
    body = <ViewerLoading />;
  } else {
    body = <FileView key={route.path} path={route.path} reloadKey={reloadKey + viewBump} deleted={deleted} state={fileState} />;
  }

  const openFile = fileKey && !deleted ? fileState.data : null;

  return (
    <FileOpsProvider
      enabled={editEnabled}
      config={config}
      tree={tree}
      repoPrefix={config?.repo_prefix ?? ""}
      refresh={refresh}
      onMoved={fileOps.onMoved}
      onRemoved={fileOps.onRemoved}
      onCreated={fileOps.onCreated}
      onOpen={onOpen}
      hasUnsaved={fileOps.hasUnsaved}
      editorText={fileOps.editorText}
    >
      <ChangesContext.Provider value={changes.enabled ? changes : null}>
        <GitContext.Provider value={git}>
          <MenuFolderPick beforeSwitch={confirmLeave} onLeave={onLeave} />
          <ShellSidebar
            tree={tree}
            viewTree={viewTree}
            root={root}
            loading={loading}
            error={error}
            rootName={rootName}
            config={config}
            hidingRoot={hidingRoot}
            state={sidebarState}
            activePath={route.path}
            changes={changes}
            onOpen={onOpen}
            onOpenGit={onOpenGit}
            confirmLeave={confirmLeave}
            onLeave={onLeave}
          />
          <SidebarInset className="min-w-0">
            <FileHeader
              rootName={rootName}
              repoPrefix={config?.repo_prefix ?? ""}
              path={route.path}
              file={openFile}
              isDir={isDir}
              liveStatus={liveStatus}
              onFolder={onFolder}
              onSearch={() => setSearchOpen(true)}
              editEnabled={editEnabled}
              readOnly={config != null && !config.no_root && !editEnabled ? (config.edit_off_reason ?? "") : undefined}
              editing={showEditor}
              dirty={dirty}
              onEdit={editAction}
              onDone={requestExit}
              git={gitHeaderFor(git, route.path, openFile, showEditor)}
              desktop={desktop}
            />
            <MainArea dropDir={folderOf(route.path, isDir)} acceptDrops={!showEditor}>
              {body}
            </MainArea>
          </SidebarInset>
          <FindController enabled={!showEditor} fileKey={route.path} searchTerm={route.hl} />
          <SearchDialog open={searchOpen} onOpenChange={setSearchOpen} folders={folders} onSelect={onSearchSelect} desktop={desktop} />
          {editEnabled ? <UnsavedDialog session={session} /> : null}
        </GitContext.Provider>
      </ChangesContext.Provider>
    </FileOpsProvider>
  );
}
