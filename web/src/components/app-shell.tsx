"use client";

import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { FileXIcon, UploadIcon } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { ChangeBanner, ChangesDiff, type BannerMode } from "@/components/changes/change-banner";
import { ChangesContext, FileChangeContext, useFileChanges } from "@/components/changes/changes-context";
import { BasketProvider, useFileReview } from "@/components/review/basket-context";
import { BasketAddAll } from "@/components/review/basket-menu";
import { BasketTargets } from "@/components/review/basket-targets";
import { hasDrag, ownMoves, useEditOps } from "@/components/edit/edit-context";
import type { EditorPaneHandle } from "@/components/edit/editor-pane";
import { FileOpsProvider } from "@/components/edit/file-ops";
import { BlameView } from "@/components/git/blame-view";
import { GitContext, useGit, useGitCompare, useGitState, type GitViewMode } from "@/components/git/git-context";
import { SidebarInset, SidebarProvider, useSidebar } from "@/components/ui/sidebar";
import { usePanelWidth, useReadingWidth } from "@/lib/prefs/layout-prefs";
import { READING_MAX, SIDEBAR_SPEC } from "@/lib/layout/panel-size";
import { warmHighlighter } from "@/lib/highlight";
import { Skeleton } from "@/components/ui/skeleton";
import { FileHeader } from "@/components/file-header";
import { FileTree } from "@/components/file-tree";
import { HiddenFilesButton } from "@/components/hidden-files-button";
import { HiddenNotice, isRevealConfirmed, ProtectedFileView, useRevealConfirmed } from "@/components/protected-file";
import { FolderView, HomeView } from "@/components/folder-view";
import { MenuFolderPick, NoRootView, reloadHome, RootSwitcher } from "@/components/root-switcher";
import { SearchDialog, type SearchTarget } from "@/components/search-dialog";
import { BinaryViewer } from "@/components/viewers/binary-viewer";
import { CodeViewer } from "@/components/viewers/code-viewer";
import { useAsync, ViewerError, ViewerLoading, type AsyncState, type ViewerProps } from "@/components/viewers/common";
import { CsvViewer } from "@/components/viewers/csv-viewer";
import { DocxViewer } from "@/components/viewers/docx-viewer";
import { ImageViewer } from "@/components/viewers/image-viewer";
import { JsonViewer } from "@/components/viewers/json-viewer";
import { MarkdownViewer } from "@/components/viewers/markdown-viewer";
import { MermaidViewer } from "@/components/viewers/mermaid-viewer";
import { PdfViewer } from "@/components/viewers/pdf-viewer";
import { TextViewer } from "@/components/viewers/text-viewer";
import { XlsxViewer } from "@/components/viewers/xlsx-viewer";
import { useChangeTracker } from "@/hooks/use-change-tracker";
import { useEvents } from "@/hooks/use-events";
import { emitHiddenChanged } from "@/lib/hiding/events";
import { clearOptimistic, pruneOptimistic, useOptimisticHidden } from "@/lib/hiding/optimistic";
import { setHidingState } from "@/lib/hiding/state-store";
import { setGitIgnored } from "@/lib/hiding/git-ignored";
import { goBack, goForward, setNavigationGuard, useRoute } from "@/hooks/use-route";
import { useTree } from "@/hooks/use-tree";
import { api, ApiError, errorMessage, isKnownProtected, noteProtected, type AppConfig, type ChangeEvent, type FileInfo, type FileKind, type HidingState } from "@/lib/api";
import { forgetAllFiles, forgetFile, forgetFileInfo, peekFileInfo, rememberFileInfo, startOpening } from "@/lib/files/file-cache";
import { CONTENT_MAX, remapPath, TEXT_KINDS } from "@/lib/changes/change-rules";
import { configureEditClient, editMaxBytes } from "@/lib/edit/edit-api";
import { isEditable } from "@/lib/edit/editor-lang";
import { isMacPlatform, isTypingTarget } from "@/lib/keys/keys";
import { APP_COMMAND_EVENT, appKeyAction, isAppCommand, type AppCommand } from "@/lib/keys/app-keys";
import { menuEchoFilter } from "@/lib/find/keys";
import { createPref, usePref } from "@/lib/prefs/prefs";
import { FindController } from "@/components/find/find-controller";
import { configureRootsClient } from "@/lib/roots/roots-api";
import { ancestors, basename, dirname } from "@/lib/files/paths";
import { buildTree, findDir, withoutHidden, type SortMode } from "@/lib/files/tree";
import { STORAGE_KEYS } from "@/lib/constants/storage-keys";

const EMPTY_SET: ReadonlySet<string> = new Set();
const NO_KINDS: FileKind[] = [];

// The sidebar's saved sort, file type filter and "changed only" toggle.
const sortPref = createPref<SortMode>(STORAGE_KEYS.sort, (raw) => (raw === "mtime" ? "mtime" : "name"), (v) => v);
const kindsPref = createPref<FileKind[]>(
  STORAGE_KEYS.kinds,
  (raw) => {
    try {
      const k: unknown = JSON.parse(raw ?? "[]");
      if (Array.isArray(k)) return k.filter((x): x is FileKind => typeof x === "string");
    } catch {
      // ignore a corrupt saved value
    }
    return NO_KINDS;
  },
  (v) => JSON.stringify(v),
);
const changedOnlyPref = createPref<boolean>(STORAGE_KEYS.changedOnly, (raw) => raw === "1", (on) => (on ? "1" : "0"));

// The editor (and CodeMirror) is only downloaded when someone actually edits.
const EditorPane = lazy(() => import("@/components/edit/editor-pane").then((m) => ({ default: m.EditorPane })));

const VIEWERS: Record<FileKind, React.ComponentType<ViewerProps>> = {
  markdown: MarkdownViewer,
  mermaid: MermaidViewer,
  image: ImageViewer,
  pdf: PdfViewer,
  json: JsonViewer,
  csv: CsvViewer,
  xlsx: XlsxViewer,
  docx: DocxViewer,
  code: CodeViewer,
  text: TextViewer,
  binary: BinaryViewer,
};

/** A file's metadata; a protected file is refused (403) and, with reveal on, asked for again with reveal.
 * Kept for the next open (file-cache.ts): a changed mtime or size drops the cached text. */
function loadFileInfo(path: string, reveal: boolean, signal?: AbortSignal): Promise<FileInfo> {
  if (reveal && isKnownProtected(path)) return api.file(path, signal, { reveal: true }).then(rememberFileInfo);
  return api
    .file(path, signal)
    .catch((e: unknown) => {
      if (!reveal || !(e instanceof ApiError) || e.status !== 403) throw e;
      return api.file(path, signal, { reveal: true }).then((f) => {
        noteProtected(path);
        return f;
      });
    })
    .then(rememberFileInfo);
}

function FileView({
  path,
  reloadKey,
  deleted,
  state,
}: {
  path: string;
  reloadKey: number;
  deleted: boolean;
  state: AsyncState<FileInfo | null>;
}) {
  const { data: file, error, loading } = state;
  // Hidden files (dotfiles, git-ignored, ignore list, protected) get no change tracking, git views or basket.
  const hidden = file?.hidden;
  const tracked = file && !deleted && !hidden ? file : null;
  // Hooks first: the early returns below would skip them.
  const fc = useFileChanges(tracked);
  // ---------- git: the diff against the last commit, or blame (only with git_enabled) ----------
  const git = useGit();
  const setGitView = git?.setView;
  const mode = git?.view?.path === path && !hidden ? git.view.mode : null;
  const entry = git?.byPath.get(path) ?? null;
  const gone = deleted || (!file && error instanceof ApiError && error.status === 404);
  const deletedInGit = gone && entry?.status === "D";
  const closeGit = useCallback(() => setGitView?.(null), [setGitView]);
  const live = gone ? null : file;
  const version = `${live ? `${live.mtime}:${live.size}` : "gone"}:${entry?.status ?? "-"}:${git?.status?.head ?? "-"}:${reloadKey}`;
  const gfc = useGitCompare(path, live, Boolean(git) && !hidden && ((mode === "compare" && Boolean(live)) || deletedInGit), version, closeGit);
  const onMode = useCallback(
    (m: BannerMode) => setGitView?.(m === "git" ? { path, mode: "compare" } : null),
    [setGitView, path],
  );
  // The review basket: the changes on screen (the git comparison's while it is shown, none under blame).
  const review = useFileReview(tracked, mode === "blame" ? null : (gfc ?? fc));
  const addAll = review && file ? <BasketAddAll review={review} path={file.path} /> : null;
  if (deletedInGit && gfc) {
    return (
      <FileChangeContext.Provider value={gfc}>
        <ChangeBanner state={gfc} git={gfc} kind={entry?.kind ?? "text"} />
        <ChangesDiff state={gfc} git={gfc} />
      </FileChangeContext.Provider>
    );
  }
  if (deleted) {
    return (
      <div className="p-6">
        <Alert>
          <FileXIcon />
          <AlertTitle>This file was deleted or moved</AlertTitle>
          <AlertDescription>
            <code className="text-xs">{path}</code> no longer exists on disk. Pick another file from the tree or search.
          </AlertDescription>
        </Alert>
      </div>
    );
  }
  if (!file) {
    if (error) {
      const status = error instanceof ApiError ? error.status : 0;
      return (
        <ViewerError
          title={status === 403 ? "Access refused" : status === 404 ? "Not found" : "Could not open this file"}
          message={
            status === 403
              ? "This path is outside the viewer root or matches the deny list, so the server refuses to serve it."
              : errorMessage(error)
          }
        />
      );
    }
    return loading ? <ViewerLoading /> : null;
  }
  if (hidden === "deny") return <ProtectedFileView file={file} reloadKey={reloadKey} />;
  const Viewer = VIEWERS[file.kind] ?? TextViewer;
  const blame = mode === "blame";
  const shown = blame ? null : (gfc ?? fc);
  const diffing = Boolean(shown?.changed && shown.showDiff);
  return (
    <FileChangeContext.Provider value={shown}>
      {hidden ? <HiddenNotice reason={hidden} /> : null}
      {gfc && !blame ? (
        <ChangeBanner state={gfc} git={gfc} kind={file.kind} onMode={fc?.changed ? onMode : undefined} actions={addAll} />
      ) : fc?.changed && !blame ? (
        <ChangeBanner state={fc} kind={file.kind} onMode={git ? onMode : undefined} actions={addAll} />
      ) : null}
      {blame ? <BlameView path={file.path} version={version} onClose={closeGit} /> : null}
      {shown && diffing ? <ChangesDiff state={shown} git={gfc ?? undefined} /> : null}
      {/* Stays mounted under the diff: scroll position and rendered diagrams survive the toggle. */}
      <BasketTargets review={review} hidden={diffing || blame}>
        <Viewer key={file.path} file={file} reloadKey={reloadKey} />
      </BasketTargets>
    </FileChangeContext.Provider>
  );
}

/** Main content area; with editing enabled, OS files dropped here are uploaded to `dropDir`. */
function MainArea({ dropDir, acceptDrops, children }: { dropDir: string; acceptDrops: boolean; children: React.ReactNode }) {
  const ops = useEditOps();
  const [over, setOver] = useState(false);
  // data-find-root: what find in the file searches in views that register no find source
  if (!ops || !acceptDrops) return <div data-find-root className="min-w-0 flex-1">{children}</div>;
  return (
    <div
      data-find-root
      className="relative min-w-0 flex-1"
      onDragOver={(e) => {
        if (hasDrag(e.dataTransfer) !== "files") return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "copy";
        if (!over) setOver(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false);
      }}
      onDrop={(e) => {
        setOver(false);
        if (hasDrag(e.dataTransfer) !== "files") return;
        e.preventDefault();
        const files = Array.from(e.dataTransfer.files ?? []);
        if (files.length) ops.upload(dropDir, files);
      }}
    >
      {children}
      {over ? (
        <div className="pointer-events-none absolute inset-2 z-30 flex items-center justify-center rounded-xl border-2 border-dashed border-primary bg-background/80">
          <div className="flex items-center gap-2 text-sm font-medium">
            <UploadIcon className="size-4" /> Drop to upload to {dropDir || "the root folder"}
          </div>
        </div>
      ) : null}
    </div>
  );
}

/** The editor, wired to the History sheet of the file-ops provider. */
function EditorSlot(props: Omit<React.ComponentProps<typeof EditorPane>, "onOpenHistory">) {
  const ops = useEditOps();
  return (
    <Suspense fallback={<ViewerLoading />}>
      <EditorPane {...props} onOpenHistory={(p) => ops?.openHistory(p)} />
    </Suspense>
  );
}

function Shell({ initialConfig }: { initialConfig: AppConfig | null }) {
  const route = useRoute();
  const { navigate } = route;
  const { tree, loading, error, refresh } = useTree();
  const { setOpen, setOpenMobile, isMobile } = useSidebar();
  const [config, setConfig] = useState<AppConfig | null>(initialConfig);
  const sort = usePref(sortPref, "name");
  const kinds = usePref(kindsPref, NO_KINDS);
  const [filter, setFilter] = useState("");
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const [searchOpen, setSearchOpen] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [deletedPath, setDeletedPath] = useState<string | null>(null);
  // ---------- "changed since you last looked" (history kept by the server) ----------
  const changes = useChangeTracker(config?.seen_enabled ? config.root_path : null, tree);
  // ---------- read-only git views (uncommitted changes, last commit, blame) ----------
  const git = useGitState(Boolean(config?.git_enabled), tree?.version);
  const changedOnly = usePref(changedOnlyPref, false);
  // ---------- editing (tier 3, only when the server says so) ----------
  const editEnabled = Boolean(config?.edit_enabled && config.edit_token);
  const editMax = editMaxBytes(config);
  /** The open edit session. `from` is the previous path while following a rename. */
  const [edit, setEdit] = useState<{ path: string; from?: string; session: number; file: FileInfo } | null>(null);
  const [dirty, setDirtyState] = useState(false);
  const dirtyRef = useRef(false);
  const editRef = useRef(edit);
  const editorRef = useRef<EditorPaneHandle>(null);
  const sessionSeq = useRef(0);
  const [unsaved, setUnsaved] = useState<{ proceed: () => void; leaving: string } | null>(null);
  const [savingForExit, setSavingForExit] = useState(false);
  const [pendingEdit, setPendingEdit] = useState<string | null>(null);
  const pathRef = useRef(route.path);
  const hashRef = useRef(route.hash);
  const configRef = useRef(config);
  /** set right before a deliberate reload into another folder (skips the beforeunload prompt) */
  const leavingRef = useRef(false);
  useEffect(() => {
    pathRef.current = route.path;
    hashRef.current = route.hash;
    editRef.current = edit;
    configRef.current = config;
  });

  // the common grammars load and compile at idle, so the first code opened highlights sooner
  useEffect(() => warmHighlighter(), []);

  useEffect(() => {
    if (initialConfig) return; // the gate already loaded it; only retry after a failed load
    const ctrl = new AbortController();
    api
      .config(ctrl.signal)
      .then((c) => {
        if (c.no_root) reloadHome(); // the server came back with no folder: show the chooser
        else setConfig(c);
      })
      .catch(() => undefined);
    return () => ctrl.abort();
  }, [initialConfig]);

  useEffect(() => {
    configureRootsClient(config?.root_token);
    if (!config?.edit_enabled || !config.edit_token) return;
    const rootPath = config.root_path ?? null;
    configureEditClient(config.edit_token, async () => {
      // The server may have restarted with a fresh token. Never adopt the token
      // of another folder: the same relative path would be written there.
      const c = await api.config();
      if (c.no_root || (c.root_path ?? null) !== rootPath) return null;
      return c.edit_enabled ? (c.edit_token ?? null) : null;
    });
  }, [config]);

  // ---------- hidden-file settings (per folder, kept by the server: /api/hiding) ----------
  const hidingRoot = config && !config.no_root ? (config.root_path ?? null) : null;
  useEffect(() => {
    setHidingState(null);
    clearOptimistic();
  }, [hidingRoot]);
  const onHidingEvent = useCallback(
    (state: HidingState) => {
      if (state.root !== hidingRoot) return;
      forgetFileInfo();
      setHidingState(state);
      emitHiddenChanged(state.client ?? null);
    },
    [hidingRoot],
  );

  /** Unsaved edits are lost on a folder switch: ask first. */
  const confirmLeave = useCallback(() => {
    const e = editRef.current;
    if (!e || !dirtyRef.current) return true;
    return window.confirm(`${basename(e.path)} has unsaved changes. Switch folders and discard them?`);
  }, []);
  const onLeave = useCallback(() => {
    leavingRef.current = true;
  }, []);
  const reloadIntoNewRoot = useCallback(() => {
    leavingRef.current = true;
    reloadHome();
  }, []);

  const changeKinds = useCallback((k: FileKind[]) => kindsPref.set(k), []);
  const changeSort = useCallback((s: SortMode) => sortPref.set(s), []);
  const changeChangedOnly = useCallback((on: boolean) => changedOnlyPref.set(on), []);
  // Leaving a file (to another file, a folder or home) records the version that was on screen.
  // A route effect, not an unmount cleanup: StrictMode re-runs cleanups.
  const { flushPending, rename: renameChanges, expectOwnWrite, ownSave, onSeenEvent, resync: resyncChanges } = changes;
  const onSaved = useCallback(
    (path: string, saved: { mtime: number; size: number; text: string }) => {
      forgetFile(path);
      ownSave({ path, ...saved });
    },
    [ownSave],
  );
  useEffect(() => flushPending(route.path), [route.path, flushPending]);

  // Hides just asked for leave the sidebar at once; the server's tree drops them a moment later.
  const optimistic = useOptimisticHidden();
  useEffect(() => {
    if (!tree) return;
    pruneOptimistic(tree);
    setGitIgnored(tree);
  }, [tree]);
  const viewTree = useMemo(
    () => (tree ? withoutHidden(tree, optimistic.paths) : null),
    [tree, optimistic],
  );
  const root = useMemo(() => (viewTree ? buildTree(viewTree) : null), [viewTree]);
  const rootName = config?.root_name ?? "DeltaDeck";

  useEffect(() => {
    const where = [route.path.split("/").pop(), config?.root_name].filter(Boolean).join(" · ");
    const name = where ? `${where} — DeltaDeck` : "DeltaDeck";
    document.title = edit && dirty ? `● ${name}` : name;
  }, [route.path, config?.root_name, edit, dirty]);

  const setDirty = useCallback((d: boolean) => {
    dirtyRef.current = d;
    setDirtyState(d);
  }, []);

  const exitEdit = useCallback(() => {
    // A save from the editor is the user's own change: no "changed since viewed" for it.
    const e = editRef.current;
    if (e) {
      expectOwnWrite(e.path, e.file.mtime);
      forgetFile(e.path);
    }
    setEdit(null);
    setDirty(false);
    setReloadKey((k) => k + 1);
  }, [setDirty, expectOwnWrite]);

  // While editing: guard in-app navigation, and the tab itself when there are unsaved changes.
  const isEditing = edit !== null;
  useEffect(() => {
    if (!isEditing) return;
    return setNavigationGuard((proceed) => {
      if (!dirtyRef.current) {
        exitEdit();
        return true;
      }
      setUnsaved({ proceed, leaving: editRef.current?.path ?? "" });
      return false;
    });
  }, [isEditing, exitEdit]);
  useEffect(() => {
    if (!edit || !dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (leavingRef.current) return;
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [edit, dirty]);

  // If the route moved away from the edited file without the guard (forced), drop the session.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (edit && route.path !== edit.path && route.path !== edit.from) exitEdit();
  }, [edit, route.path, exitEdit]);

  const requestExit = useCallback(() => {
    if (!editRef.current) return;
    if (!dirtyRef.current) exitEdit();
    else setUnsaved({ proceed: () => undefined, leaving: editRef.current.path });
  }, [exitEdit]);

  const resolveUnsaved = async (choice: "save" | "discard") => {
    const u = unsaved;
    if (!u) return;
    if (choice === "save") {
      setSavingForExit(true);
      const ok = (await editorRef.current?.save()) ?? false;
      setSavingForExit(false);
      if (!ok) {
        // The editor shows why (conflict, invalid JSON, ...); stay here.
        setUnsaved(null);
        return;
      }
    }
    setUnsaved(null);
    exitEdit();
    u.proceed();
  };

  // Auto-expand the folders leading to the open file (adjusting state during render).
  const [autoFor, setAutoFor] = useState<string | null>(null);
  if (autoFor !== route.path) {
    setAutoFor(route.path);
    const anc = ancestors(route.path);
    if (anc.some((a) => !expanded.has(a))) setExpanded((prev) => new Set([...prev, ...anc]));
  }

  // Scroll to the top when switching files (unless a hash/hl target will scroll for us).
  const lastPath = useRef(route.path);
  useEffect(() => {
    if (lastPath.current !== route.path) {
      lastPath.current = route.path;
      if (!hashRef.current && !route.hl) window.scrollTo({ top: 0 });
    }
  }, [route.path, route.hl]);

  const onToggle = useCallback((path: string, open: boolean) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (open) next.add(path);
      else next.delete(path);
      return next;
    });
  }, []);

  const onOpen = useCallback(
    (path: string) => {
      navigate(path);
      if (isMobile) setOpenMobile(false);
    },
    [navigate, isMobile, setOpenMobile],
  );

  const setGitView = git?.setView;
  /** Uncommitted feed: open the file showing its changes since the last commit. */
  const onOpenGit = useCallback(
    (path: string) => {
      setGitView?.({ path, mode: "compare" });
      onOpen(path);
    },
    [setGitView, onOpen],
  );

  const onFolder = useCallback(
    (path: string) => {
      setFilter("");
      if (path) setExpanded((prev) => new Set([...prev, ...ancestors(path), path]));
      if (isMobile) setOpenMobile(true);
      else setOpen(true);
      navigate(path);
      requestAnimationFrame(() => {
        document.querySelector(`[data-dir="${CSS.escape(path)}"]`)?.scrollIntoView({ block: "nearest" });
      });
    },
    [isMobile, setOpen, setOpenMobile, navigate],
  );

  // Live updates.
  const onChange = useCallback(
    (ev: ChangeEvent) => {
      refresh();
      // Before any reload below: a viewer reloading must not find the old text in the cache.
      for (const p of [...ev.added, ...ev.modified, ...ev.deleted]) forgetFile(p);
      for (const r of ev.renames) {
        forgetFile(r.from);
        forgetFile(r.to);
      }
      if (ev.hidden_changed) {
        forgetFileInfo();
        emitHiddenChanged();
      }
      // Before any navigation: following a rename is not leaving the file.
      for (const r of ev.renames) renameChanges(r.from, r.to);
      const cur = pathRef.current;
      if (!cur) return;
      const editing = editRef.current && editRef.current.path === cur ? editorRef.current : null;
      // Renames are inferred server-side (same size, mtime and name); no client guessing.
      const rename = ev.renames.find((r) => r.from === cur);
      if (rename) {
        if (!ownMoves.has(rename.from)) toast.info("The open file was moved", { description: `${rename.from} → ${rename.to}` });
        // Commit the editor's new path before the route changes so the session survives.
        if (editRef.current?.path === cur) flushSync(() => setEdit((e) => (e ? { ...e, path: rename.to, from: cur } : e)));
        navigate(rename.to, { replace: true, hash: hashRef.current || undefined, force: true });
        return;
      }
      if (ev.added.includes(cur)) {
        setDeletedPath(null);
        setReloadKey((k) => k + 1);
        editing?.externalChange("added");
        return;
      }
      if (ev.deleted.some((d) => d === cur || cur.startsWith(`${d}/`))) {
        const gone = () => {
          if (pathRef.current !== cur) return;
          if (editing) editing.externalChange("deleted");
          else setDeletedPath(cur);
        };
        if (!ev.hidden_changed) {
          gone();
          return;
        }
        // A .gitignore change or a hide rule can hide the open file without deleting it: still there, reload it.
        loadFileInfo(cur, Boolean(configRef.current?.reveal_enabled)).then(
          () => {
            if (pathRef.current === cur && !editing) setReloadKey((k) => k + 1);
          },
          (e: unknown) => {
            if (e instanceof ApiError && e.status === 404) gone();
          },
        );
        return;
      }
      if (ev.modified.includes(cur)) {
        setReloadKey((k) => k + 1);
        editing?.externalChange("modified");
      }
    },
    [refresh, navigate, renameChanges],
  );
  /** Follow a folder switch from another tab, or a restart with another / no folder. */
  const checkRoot = useCallback(() => {
    api
      .config()
      .then((c) => {
        const prev = configRef.current;
        if (!prev) {
          if (c.no_root) reloadIntoNewRoot();
          else setConfig(c);
          return;
        }
        if (!c.no_root && (c.root_path ?? null) === (prev.root_path ?? null)) return;
        if (editRef.current && dirtyRef.current) {
          toast.warning("The folder was switched in another window", {
            id: "root-switched", // checked on every reconnect attempt: show it once
            description: "Your unsaved edits can no longer be saved here. Copy them, then reload.",
            duration: Infinity,
            action: { label: "Reload", onClick: reloadIntoNewRoot },
          });
        } else reloadIntoNewRoot();
      })
      .catch(() => undefined);
  }, [reloadIntoNewRoot]);
  const onReconnect = useCallback(() => {
    forgetAllFiles();
    refresh();
    setReloadKey((k) => k + 1);
    // Changes may have been missed while disconnected: let the editor compare with the disk.
    if (editRef.current) editorRef.current?.externalChange("modified");
    resyncChanges();
    emitHiddenChanged();
    // The stream also drops when the folder is switched (from another tab): follow it.
    checkRoot();
  }, [refresh, checkRoot, resyncChanges]);
  // A stream that keeps failing (409 with no folder selected) never reopens: re-check there too.
  const liveStatus = useEvents(onChange, onReconnect, checkRoot, onSeenEvent, onHidingEvent);

  // Keyboard: "/" and Cmd/Ctrl-K open search.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((o) => !o);
        return;
      }
      if (e.key === "/" && !e.metaKey && !e.ctrlKey && !e.altKey && !isTypingTarget(e.target)) {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const onSearchSelect = useCallback(
    (t: SearchTarget) => {
      if (t.match && (t.kind === "text" || t.kind === "code" || t.kind === "json")) {
        navigate(t.path, { hash: `L${t.match.line}` });
      } else if (t.match && (t.kind === "markdown" || t.kind === "mermaid" || t.kind === "docx")) {
        navigate(t.path, { hl: t.query, hll: t.match.text.trim().slice(0, 200) });
      } else {
        navigate(t.path);
      }
    },
    [navigate],
  );

  const folders = useMemo(() => (tree ? tree.dirs.filter((d) => d && !d.includes("/")).sort() : []), [tree]);
  const dirNode = root && route.path ? findDir(root, route.path) : null;
  const isDir = Boolean(dirNode);
  const deleted = deletedPath !== null && deletedPath === route.path;
  const fileKey = route.path && tree && !isDir ? route.path : "";
  const revealEnabled = Boolean(config?.reveal_enabled);
  // A protected file is refused (403); with reveal on, ask again for its metadata only
  // (straight away when the tree already listed it as protected).
  // Opened before: the metadata kept from then renders at once (with the viewers' cached text)
  // and is asked for again; a changed file then reloads the viewer (viewBump).
  const fileState = useAsync<FileInfo | null>(
    fileKey,
    reloadKey,
    (signal) => (fileKey ? loadFileInfo(fileKey, revealEnabled, signal) : Promise.resolve(null)),
    "",
    () => (fileKey ? peekFileInfo(fileKey) : undefined),
    true,
  );
  const [viewBump, setViewBump] = useState(0);
  const reloadKeyRef = useRef(reloadKey);
  useEffect(() => {
    reloadKeyRef.current = reloadKey;
  });
  const shownRef = useRef<{ info: FileInfo; reloadKey: number } | null>(null);
  useEffect(() => {
    const info = fileState.data;
    if (!info) return;
    const prev = shownRef.current;
    const reload = reloadKeyRef.current;
    shownRef.current = { info, reloadKey: reload };
    // A reload refetches by itself; only a cached version replaced by a newer one needs this.
    if (prev && prev.info.path === info.path && prev.reloadKey === reload && (prev.info.mtime !== info.mtime || prev.info.size !== info.size))
      setViewBump((n) => n + 1);
  }, [fileState.data]);
  // Opened for the first time: its text is asked for alongside the metadata (the kind is the
  // tree's), and the viewer joins that request. Files not in the tree (hidden, protected) wait.
  const treeRef = useRef(tree);
  useEffect(() => {
    treeRef.current = tree;
  });
  useEffect(() => {
    if (!fileKey || peekFileInfo(fileKey)) return;
    const entry = treeRef.current?.files.find((f) => f.path === fileKey);
    if (!entry) return;
    const ctrl = new AbortController();
    startOpening(entry, ctrl.signal);
    return () => ctrl.abort();
  }, [fileKey]);

  const showEditor = edit !== null && (route.path === edit.path || route.path === edit.from);
  // A protected .env offers Edit only after "Show contents", so Edit never skips that confirmation.
  const revealConfirmed = useRevealConfirmed(fileState.data?.path);
  const protectedGate = fileState.data?.hidden !== "deny" || revealConfirmed;

  const startEdit = useCallback(() => {
    const f = fileState.data;
    if (!editEnabled || !f || !isEditable(f, editMax) || f.path !== pathRef.current) return;
    if (f.hidden === "deny" && !isRevealConfirmed(f.path)) return;
    sessionSeq.current += 1;
    setDirty(false);
    setEdit({ path: f.path, session: sessionSeq.current, file: f });
  }, [editEnabled, editMax, fileState.data, setDirty]);

  // The header's Edit, and Cmd/Ctrl+I: only when Edit is offered (a protected .env after "Show contents").
  const editAction =
    editEnabled && !showEditor && !deleted && protectedGate && isEditable(fileState.data, editMax) && fileState.data?.path === route.path
      ? startEdit
      : undefined;
  const commandsRef = useRef<Partial<Record<AppCommand, () => void>>>({});
  useEffect(() => {
    commandsRef.current = { edit: editAction, done: showEditor ? requestExit : undefined, back: goBack, forward: goForward };
  }, [editAction, showEditor, requestExit]);
  const desktop = Boolean(config?.desktop);

  // Keyboard: Cmd/Ctrl+I edits the open file; in the desktop app Cmd/Ctrl+[ / ] go back / forward
  // (a browser has its own keys for those). The desktop menu has the same items: its command
  // right after a key the page saw is that key's echo.
  useEffect(() => {
    const mac = isMacPlatform();
    const echo = menuEchoFilter<AppCommand>();
    const modalOpen = () =>
      !!document.querySelector("[role=dialog][data-state=open],[role=alertdialog][data-state=open],[role=menu][data-state=open]");
    const onKey = (e: KeyboardEvent) => {
      const action = appKeyAction(e, mac);
      if (!action) return;
      if (action !== "edit" && !desktop) return;
      // recorded on repeats too: the menu accelerator fires again on each one
      echo.key(action);
      if (e.repeat) {
        if (!e.defaultPrevented && !isTypingTarget(e.target)) e.preventDefault();
        return;
      }
      // text fields (CodeMirror: Cmd+I selects, Cmd+[ / ] indent) keep their keys
      if (e.defaultPrevented || isTypingTarget(e.target) || modalOpen()) return;
      const run = commandsRef.current[action];
      if (!run) return;
      e.preventDefault();
      run();
    };
    const onMenu = (e: Event) => {
      const action = (e as CustomEvent<unknown>).detail;
      if (!isAppCommand(action) || !echo.menu(action) || modalOpen()) return;
      commandsRef.current[action]?.();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener(APP_COMMAND_EVENT, onMenu);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(APP_COMMAND_EVENT, onMenu);
    };
  }, [desktop]);

  // A file created from the UI opens straight in the editor once its info has loaded.
  useEffect(() => {
    if (!pendingEdit || route.path !== pendingEdit || fileState.data?.path !== pendingEdit) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPendingEdit(null);
    if (!edit) startEdit();
  }, [pendingEdit, route.path, fileState.data, edit, startEdit]);

  // ---------- callbacks for the file operations ----------

  const onMoved = useCallback(
    (from: string, to: string) => {
      renameChanges(from, to);
      const remap = (p: string) => remapPath(p, from, to);
      setExpanded((prev) => {
        let changed = false;
        const next = new Set<string>();
        for (const p of prev) {
          const m = remap(p);
          if (m !== null) changed = true;
          next.add(m ?? p);
        }
        return changed ? next : prev;
      });
      const cur = pathRef.current;
      const next = remap(cur);
      if (next === null) return;
      const e = editRef.current;
      if (e) {
        const np = remap(e.path) ?? e.path;
        flushSync(() => setEdit((x) => (x ? { ...x, path: np, from: x.path } : x)));
      }
      navigate(next, { replace: true, force: true, hash: hashRef.current || undefined });
    },
    [navigate, renameChanges],
  );
  const onRemoved = useCallback(
    (path: string) => {
      const cur = pathRef.current;
      if (cur !== path && !cur.startsWith(`${path}/`)) return;
      if (editRef.current) {
        setEdit(null);
        setDirty(false);
      }
      navigate(dirname(path), { force: true });
    },
    [navigate, setDirty],
  );
  const onCreated = useCallback(
    (path: string, isDir: boolean) => {
      if (isDir) {
        setExpanded((prev) => new Set([...prev, ...ancestors(path), path]));
        navigate(path);
        return;
      }
      setPendingEdit(path);
      navigate(path);
    },
    [navigate],
  );
  const hasUnsaved = useCallback((path: string) => {
    const e = editRef.current;
    return !!e && dirtyRef.current && (e.path === path || e.path.startsWith(`${path}/`));
  }, []);
  const editorText = useCallback(
    (path: string) => (editRef.current?.path === path ? (editorRef.current?.getText() ?? null) : null),
    [],
  );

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
        onSaved={edit.file.hidden === "deny" ? undefined : onSaved}
      />
    );
  } else if (!route.path) {
    body = error && !tree ? <ViewerError title="Cannot reach the viewer API" message={error} /> : (
      <HomeView tree={viewTree} root={root} rootName={rootName} onOpen={onOpen} />
    );
  } else if (dirNode) {
    body = <FolderView node={dirNode} sort={sort} onOpen={onOpen} />;
  } else if (!tree && loading) {
    body = <ViewerLoading />;
  } else {
    body = <FileView key={route.path} path={route.path} reloadKey={reloadKey + viewBump} deleted={deleted} state={fileState} />;
  }

  const dropDir = isDir ? route.path : route.path ? dirname(route.path) : "";

  // Header actions of the git views: for the open file (and a file deleted since the last commit).
  const openFile = fileKey && !deleted ? fileState.data : null;
  const gitEntry = git && route.path ? (git.byPath.get(route.path) ?? null) : null;
  const gitMode: GitViewMode | null = git?.view?.path === route.path ? git.view.mode : null;
  const gitHeader =
    git && !showEditor && !openFile?.hidden && (openFile?.path === route.path || gitEntry?.status === "D")
      ? {
          status: gitEntry?.status ?? null,
          mode: gitMode,
          canBlame: Boolean(openFile && TEXT_KINDS.has(openFile.kind) && openFile.size <= CONTENT_MAX && gitEntry?.status !== "??"),
          onMode: (m: GitViewMode | null) => git.setView(m ? { path: route.path, mode: m } : null),
        }
      : undefined;

  return (
    <FileOpsProvider
      enabled={editEnabled}
      config={config}
      tree={tree}
      repoPrefix={config?.repo_prefix ?? ""}
      refresh={refresh}
      onMoved={onMoved}
      onRemoved={onRemoved}
      onCreated={onCreated}
      onOpen={onOpen}
      hasUnsaved={hasUnsaved}
      editorText={editorText}
    >
      <ChangesContext.Provider value={changes.enabled ? changes : null}>
        <GitContext.Provider value={git}>
          <MenuFolderPick beforeSwitch={confirmLeave} onLeave={onLeave} />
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
            sort={sort}
            onSortChange={changeSort}
            kinds={kinds}
            onKindsChange={changeKinds}
            filter={filter}
            onFilterChange={setFilter}
            expanded={expanded}
            onToggle={onToggle}
            activePath={route.path}
            onOpen={onOpen}
            changed={changes.enabled ? changes.changed : EMPTY_SET}
            changesEnabled={changes.enabled}
            changedOnly={changedOnly}
            onChangedOnlyChange={changeChangedOnly}
            onMarkAllSeen={changes.markAllSeen}
            onClearHistory={changes.clearHistory}
            onOpenGit={onOpenGit}
            hidingRoot={hidingRoot && config?.hiding_enabled !== false ? hidingRoot : null}
          />
          <SidebarInset className="min-w-0">
            <FileHeader
              rootName={rootName}
              repoPrefix={config?.repo_prefix ?? ""}
              path={route.path}
              file={fileKey && !deleted ? fileState.data : null}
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
              git={gitHeader}
              desktop={desktop}
            />
            <MainArea dropDir={dropDir} acceptDrops={!showEditor}>
              {body}
            </MainArea>
          </SidebarInset>
          <FindController enabled={!showEditor} fileKey={route.path} searchTerm={route.hl} />
          <SearchDialog open={searchOpen} onOpenChange={setSearchOpen} folders={folders} onSelect={onSearchSelect} desktop={desktop} />
          {editEnabled ? (
            <AlertDialog open={!!unsaved} onOpenChange={(o) => !o && !savingForExit && (setUnsaved(null), setPendingEdit(null))}>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Save changes to {basename(unsaved?.leaving ?? "") || "this file"}?</AlertDialogTitle>
                  <AlertDialogDescription>Your edits are not saved yet. If you discard them they are lost.</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel disabled={savingForExit}>Cancel</AlertDialogCancel>
                  <Button variant="destructive" disabled={savingForExit} onClick={() => void resolveUnsaved("discard")}>
                    Discard
                  </Button>
                  <AlertDialogAction
                    disabled={savingForExit}
                    onClick={(e) => {
                      e.preventDefault();
                      void resolveUnsaved("save");
                    }}
                  >
                    {savingForExit ? "Saving..." : "Save"}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          ) : null}
        </GitContext.Provider>
      </ChangesContext.Provider>
    </FileOpsProvider>
  );
}

/** Loads the config first: with no folder selected the tree/content APIs answer 409, so don't mount them. */
export function AppShell() {
  const [loaded, setLoaded] = useState<{ config: AppConfig | null } | null>(null);
  useEffect(() => {
    const ctrl = new AbortController();
    api.config(ctrl.signal).then(
      (config) => {
        configureRootsClient(config.root_token);
        setLoaded({ config });
      },
      () => {
        // Unreachable server: the shell shows the usual errors and reconnects.
        if (!ctrl.signal.aborted) setLoaded({ config: null });
      },
    );
    return () => ctrl.abort();
  }, []);
  if (!loaded) {
    return (
      <div className="flex h-svh">
        <div className="w-80 space-y-2 border-r p-3">
          {Array.from({ length: 12 }).map((_, i) => (
            <Skeleton key={i} className="h-5 w-full" />
          ))}
        </div>
        <div className="flex-1 space-y-3 p-6">
          <Skeleton className="h-8 w-1/3" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      </div>
    );
  }
  if (loaded.config?.no_root) return <NoRootView switchEnabled={loaded.config.root_switch_enabled ?? false} />;
  return (
    <LayoutProvider>
      <BasketProvider pathPrefix={loaded.config?.repo_prefix ?? ""}>
        <Shell initialConfig={loaded.config} />
      </BasketProvider>
    </LayoutProvider>
  );
}

/** The sidebar provider with the saved sidebar width and reading width as CSS variables (resize-handle.tsx; the contents panel sets its own). */
function LayoutProvider({ children }: { children: React.ReactNode }) {
  const sidebar = usePanelWidth(SIDEBAR_SPEC);
  const reading = useReadingWidth();
  return (
    <SidebarProvider
      style={{
        ["--sidebar-width" as string]: `${sidebar}px`,
        ["--reading-width" as string]: READING_MAX[reading],
        ["--header-h" as string]: "3.5rem",
      }}
    >
      {children}
    </SidebarProvider>
  );
}
