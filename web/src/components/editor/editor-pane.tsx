"use client";

import { lazy, Suspense, useCallback, useImperativeHandle, useMemo, useRef, useState, type Ref } from "react";
import { useTheme } from "next-themes";
import {
  AlertTriangleIcon,
  CheckIcon,
  ClipboardCopyIcon,
  Columns2Icon,
  EyeIcon,
  FileWarningIcon,
  HistoryIcon,
  Loader2Icon,
  LockIcon,
  PencilIcon,
  RotateCcwIcon,
  SaveIcon,
  SearchIcon,
  UploadIcon,
  WrapTextIcon,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { AlertDialogAction } from "@/components/ui/alert-dialog";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { SkeletonStack } from "@/components/common/states";
import { Toggle } from "@/components/ui/toggle";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { WithTooltip } from "@/components/common/with-tooltip";
import { TooltipButton } from "@/components/common/tooltip-button";
import { ViewerError } from "@/components/viewers/common";
import { ARTICLE_CLASS, MarkdownMarkup, markdownComponents } from "@/components/viewers/markdown-viewer";
import { MermaidDiagram } from "@/components/viewers/mermaid-viewer";
import { useEditorDirty } from "@/hooks/editor/use-editor-dirty";
import { useEditorImageDrop } from "@/hooks/editor/use-editor-image-drop";
import type { DiskChange } from "@/hooks/editor/types";
import { useConflictActions } from "@/hooks/editor/use-conflict-actions";
import { useDiskSync } from "@/hooks/editor/use-disk-sync";
import { useEditorKeys } from "@/hooks/editor/use-editor-keys";
import { useEditorPrefs, type EditorMode as Mode } from "@/hooks/editor/use-editor-prefs";
import { useEditorSave } from "@/hooks/editor/use-editor-save";
import { useEditorSession } from "@/hooks/editor/use-editor-session";
import { useRoute } from "@/hooks/use-route";
import type { FileInfo } from "@/lib/api";
import { editMaxBytes } from "@/lib/edit/edit-api";
import { editorLangFor } from "@/lib/edit/editor-lang";
import { jsonProblem } from "@/lib/edit/json-problem";
import { cn } from "@/lib/utils";
import { useEditOps } from "./edit-context";
import { DiffView } from "@/components/diff/diff-view";
import { COMMON_MESSAGES } from "@/lib/messages/common";
const CodeEditor = lazy(() => import("./code-editor"));

export interface EditorPaneHandle {
  /** Save now; resolves true when the file on disk now has the editor's content. */
  save: () => Promise<boolean>;
  /** The live-updates stream reported a change to the open file. */
  externalChange: (kind: DiskChange) => void;
  getText: () => string | null;
}

export interface EditorPaneProps {
  path: string;
  file: FileInfo;
  onDirtyChange: (dirty: boolean) => void;
  /** Leave edit mode (the caller prompts when there are unsaved changes). */
  onExit: () => void;
  onOpenHistory: (path: string) => void;
  /** a file was saved (for the caller's own bookkeeping): what is on disk now */
  onSaved?: (path: string, saved: { mtime: number; size: number; text: string }) => void;
  handleRef?: Ref<EditorPaneHandle>;
}

export function EditorPane({ path, file, onDirtyChange, onExit, onOpenHistory, onSaved, handleRef }: EditorPaneProps) {
  const { resolvedTheme } = useTheme();
  const dark = resolvedTheme === "dark";
  const isMd = file.kind === "markdown";
  const isMmd = file.kind === "mermaid";
  const hasPreview = isMd || isMmd;
  const isJson = file.kind === "json";
  /** a protected .env file (opened after reveal): loaded with reveal, saved with no history kept */
  const secret = file.hidden === "deny";
  const editOps = useEditOps();

  const { mode, setMode, wrap, setWrap } = useEditorPrefs(file.kind);
  const [showDiff, setShowDiff] = useState(true);
  const previewRef = useRef<HTMLDivElement>(null);
  const session = useEditorSession(path, editMaxBytes(editOps?.config), secret);
  const { editorRef, pathRef, loaded, loadError, missing, liveText, scheduleLiveText } = session;
  const dirtyState = useEditorDirty(editorRef, onDirtyChange);
  const { dirty, updateDirty, markClean } = dirtyState;

  const onDocChange = useCallback(() => {
    updateDirty();
    scheduleLiveText();
  }, [updateDirty, scheduleLiveText]);

  const disk = useDiskSync(session, dirtyState);
  const { conflict, checkDisk } = disk;
  const { saving, doSave, jsonDialog, setJsonDialog } = useEditorSave(session, { ...disk, isJson, onSaved, hasEdits: dirtyState.hasEdits });

  useImperativeHandle(
    handleRef,
    () => ({
      save: () => doSave(false),
      externalChange: (kind) => void checkDisk(kind),
      getText: () => editorRef.current?.getText() ?? null,
    }),
    [doSave, checkDisk, editorRef],
  );

  const saveNow = useCallback(() => void doSave(false), [doSave]);
  useEditorKeys(saveNow, onExit);
  const { overwrite, reloadTheirs, copyMine } = useConflictActions(session, { ...disk, doSave });
  const { uploading, onFiles } = useEditorImageDrop(isMd, pathRef, editorRef);

  const onScrollFraction = useCallback((f: number) => {
    const el = previewRef.current;
    if (!el) return;
    const max = el.scrollHeight - el.clientHeight;
    if (max > 0) el.scrollTop = f * max;
  }, []);

  const { navigate } = useRoute();
  const scrollPreviewTo = useCallback((id: string) => {
    const root = document.querySelector<HTMLElement>("[data-edit-preview]");
    const el =
      root?.querySelector<HTMLElement>(`#${CSS.escape(id)}`) ?? root?.querySelector<HTMLElement>(`#user-content-${CSS.escape(id)}`);
    el?.scrollIntoView({ block: "start" });
  }, []);

  const components = useMemo(
    () => markdownComponents(path, { navigate, selectHeading: scrollPreviewTo, scrollToId: scrollPreviewTo }),
    [path, navigate, scrollPreviewTo],
  );

  const liveJson = useMemo(() => (isJson && loaded ? jsonProblem(liveText) : null), [isJson, loaded, liveText]);
  const lang = useMemo(() => editorLangFor(file.name, file.ext, file.kind), [file.name, file.ext, file.kind]);

  if (loadError) {
    return (
      <ViewerError title="Cannot edit this file" message={loadError}>
        <Button variant="outline" size="sm" className="mt-2" onClick={onExit}>
          Back to viewer
        </Button>
      </ViewerError>
    );
  }

  const showEditor = !hasPreview || mode !== "preview";
  const showPreview = hasPreview && mode !== "editor";

  return (
    <div className="flex h-[calc(100svh-var(--header-h))] min-h-0 flex-col" data-editor-pane>
      <div
        role="toolbar"
        aria-label="Editor"
        className="flex shrink-0 flex-wrap items-center gap-1 border-b bg-muted/30 px-2 py-1"
      >
        {hasPreview ? (
          <ToggleGroup
            type="single"
            size="sm"
            variant="outline"
            value={mode}
            onValueChange={(v) => v && setMode(v as Mode)}
            aria-label="Layout"
          >
            <ToggleGroupItem value="editor" aria-label="Editor only">
              <PencilIcon /> <span className="hidden sm:inline">Editor</span>
            </ToggleGroupItem>
            <ToggleGroupItem value="split" aria-label="Editor and preview">
              <Columns2Icon /> <span className="hidden sm:inline">Split</span>
            </ToggleGroupItem>
            <ToggleGroupItem value="preview" aria-label="Preview only">
              <EyeIcon /> <span className="hidden sm:inline">Preview</span>
            </ToggleGroupItem>
          </ToggleGroup>
        ) : null}
        <WithTooltip tip="Wrap long lines">
          <Toggle size="sm" pressed={wrap} onPressedChange={setWrap} aria-label="Wrap long lines">
            <WrapTextIcon />
          </Toggle>
        </WithTooltip>
        <TooltipButton
          label="Find and replace (⌘F)"
          onClick={() => {
            if (mode === "preview") setMode("split");
            requestAnimationFrame(() => editorRef.current?.openSearch());
          }}
        >
          <SearchIcon />
        </TooltipButton>
        {isJson && loaded ? (
          liveJson ? (
            <button
              type="button"
              className="ml-1 inline-flex max-w-[40ch] items-center gap-1 truncate rounded px-1.5 py-0.5 text-xs text-destructive hover:bg-destructive/10"
              onClick={() => editorRef.current?.gotoLine(liveJson.line, liveJson.col)}
              title={liveJson.message}
            >
              <AlertTriangleIcon className="size-3.5 shrink-0" /> JSON error at {liveJson.line}:{liveJson.col}
            </button>
          ) : (
            <span className="ml-1 inline-flex items-center gap-1 text-xs text-muted-foreground">
              <CheckIcon className="size-3.5 text-emerald-600" /> valid JSON
            </span>
          )
        ) : null}
        {uploading ? (
          <span className="ml-1 inline-flex items-center gap-1 text-xs text-muted-foreground">
            <UploadIcon className="size-3.5" /> uploading...
          </span>
        ) : null}
        <div className="flex-1" />
        <span className="mr-1 hidden text-xs text-muted-foreground sm:inline" aria-live="polite">
          {saving ? COMMON_MESSAGES.saving : dirty ? "Unsaved changes" : loaded ? "All changes saved" : ""}
        </span>
        {secret ? null : (
          <TooltipButton label="Version history" onClick={() => onOpenHistory(path)}>
            <HistoryIcon />
          </TooltipButton>
        )}
        <Button size="sm" variant={dirty ? "default" : "outline"} onClick={() => void doSave(false)} disabled={!loaded || saving}>
          {saving ? <Loader2Icon className="animate-spin" /> : <SaveIcon />} Save
          <kbd className="ml-1 hidden font-mono text-[10px] opacity-70 md:inline">⌘S</kbd>
        </Button>
        <Button size="sm" variant="ghost" onClick={onExit}>
          Done
        </Button>
      </div>

      {secret ? (
        <div className="flex shrink-0 items-center gap-2 border-b bg-muted/40 px-4 py-1.5 text-xs text-muted-foreground">
          <LockIcon className="size-3.5 shrink-0" aria-hidden />
          Protected file: not searched or tracked, and no history is kept (saving overwrites it).
        </div>
      ) : null}

      {missing ? (
        <Alert className="m-2 w-auto shrink-0">
          <FileWarningIcon />
          <AlertTitle>This file no longer exists on disk</AlertTitle>
          <AlertDescription>
            {secret
              ? "It was deleted or moved. Protected files cannot be created from the editor."
              : `It was deleted or moved. Saving will create it again at ${path}.`}
          </AlertDescription>
        </Alert>
      ) : null}

      {conflict ? (
        <Alert variant="destructive" className="m-2 w-auto shrink-0" role="alert">
          <AlertTriangleIcon />
          <AlertTitle>
            {conflict.reason === "save"
              ? "Not saved: the file was changed on disk since you opened it"
              : "The file was changed on disk while you were editing"}
          </AlertTitle>
          <AlertDescription className="w-full">
            <div className="mt-1 flex flex-wrap gap-2">
              <Button size="sm" variant="destructive" onClick={() => void overwrite()}>
                <SaveIcon /> Overwrite with mine
              </Button>
              <Button size="sm" variant="outline" onClick={() => void reloadTheirs()}>
                <RotateCcwIcon /> Reload theirs (discard mine)
              </Button>
              <Button size="sm" variant="outline" onClick={() => void copyMine()}>
                <ClipboardCopyIcon /> Copy mine to clipboard
              </Button>
              {conflict.theirs ? (
                <Button size="sm" variant="ghost" onClick={() => setShowDiff((s) => !s)}>
                  {showDiff ? "Hide changes" : "Show changes"}
                </Button>
              ) : null}
            </div>
            {conflict.theirs && showDiff ? (
              <DiffView
                className="mt-2 w-full text-foreground"
                oldText={conflict.theirs.text}
                newText={liveText}
                oldLabel="on disk (theirs)"
                newLabel="editor (mine)"
              />
            ) : null}
          </AlertDescription>
        </Alert>
      ) : null}

      <div className={cn("grid min-h-0 flex-1", showEditor && showPreview ? "grid-rows-2 md:grid-cols-2 md:grid-rows-1" : "grid-cols-1")}>
        <div className={cn("min-h-0 min-w-0", !showEditor && "hidden", showPreview && "border-b md:border-r md:border-b-0")}>
          {loaded ? (
            <Suspense fallback={<Skeleton className="m-4 h-40" />}>
              <CodeEditor
                handleRef={editorRef}
                initialText={loaded.text}
                crlf={loaded.crlf}
                lang={lang}
                dark={dark}
                wrap={wrap}
                label={`Editing ${path}`}
                path={path}
                tree={editOps?.tree}
                onDocChange={onDocChange}
                onSave={() => void doSave(false)}
                onEscape={() => {
                  onExit();
                  return true;
                }}
                onFiles={onFiles}
                onScrollFraction={showPreview ? onScrollFraction : undefined}
                onReady={() => {
                  markClean(editorRef.current?.getDoc() ?? null);
                  editorRef.current?.focus();
                }}
              />
            </Suspense>
          ) : (
            <SkeletonStack className="space-y-2 p-4" rows={["h-4 w-2/3", "h-4 w-1/2", "h-4 w-3/5"]} />
          )}
        </div>
        {showPreview ? (
          <div ref={previewRef} className="min-h-0 min-w-0 overflow-auto" aria-label="Preview" data-edit-preview>
            {isMd ? (
              <div className="px-4 py-6 md:px-8">
                <article className={cn(ARTICLE_CLASS, "mx-auto max-w-4xl")}>
                  <MarkdownMarkup text={liveText} components={components} />
                </article>
              </div>
            ) : (
              <div className="p-4">
                {liveText.trim() ? (
                  <MermaidDiagram source={liveText} variant="file" />
                ) : (
                  <p className="text-sm text-muted-foreground">Empty diagram.</p>
                )}
              </div>
            )}
          </div>
        ) : null}
      </div>

      <ConfirmDialog
        open={!!jsonDialog}
        onOpenChange={(o) => !o && setJsonDialog(null)}
        title="This is not valid JSON"
        description={
          <>
            Line {jsonDialog?.line}, column {jsonDialog?.col}: {jsonDialog?.message}
          </>
        }
        extra={
          <AlertDialogAction
            variant="outline"
            onClick={() => {
              const p = jsonDialog;
              if (p) requestAnimationFrame(() => editorRef.current?.gotoLine(p.line, p.col));
            }}
          >
            Go to error
          </AlertDialogAction>
        }
        action="Save anyway"
        actionVariant="destructive"
        onAction={() => void doSave(true)}
      />
    </div>
  );
}
