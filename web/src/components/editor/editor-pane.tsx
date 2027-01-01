"use client";

import { lazy, Suspense, useCallback, useImperativeHandle, useMemo, useRef, useState, type Ref } from "react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { SkeletonStack } from "@/components/common/states";
import { ViewerError } from "@/components/viewers/common";
import type { DiskChange } from "@/hooks/editor/types";
import { useConflictActions } from "@/hooks/editor/use-conflict-actions";
import { useDiskSync } from "@/hooks/editor/use-disk-sync";
import { useEditorDirty } from "@/hooks/editor/use-editor-dirty";
import { useEditorImageDrop } from "@/hooks/editor/use-editor-image-drop";
import { useEditorKeys } from "@/hooks/editor/use-editor-keys";
import { useEditorPrefs } from "@/hooks/editor/use-editor-prefs";
import { useEditorSave } from "@/hooks/editor/use-editor-save";
import { useEditorSession } from "@/hooks/editor/use-editor-session";
import type { FileInfo } from "@/lib/api";
import { editMaxBytes } from "@/lib/edit/edit-api";
import { editorLangFor } from "@/lib/edit/editor-lang";
import { jsonProblem } from "@/lib/edit/json-problem";
import { cn } from "@/lib/utils";
import { useEditOps } from "./edit-context";
import { ConflictAlert, MissingFileAlert, ProtectedEditNotice } from "./editor-banners";
import { EditorPreview } from "./editor-preview";
import { EditorToolbar } from "./editor-toolbar";
import { JsonErrorDialog } from "./json-error-dialog";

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
  const hasPreview = isMd || file.kind === "mermaid";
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
      <EditorToolbar
        hasPreview={hasPreview}
        mode={mode}
        onMode={setMode}
        wrap={wrap}
        onWrap={setWrap}
        onFind={() => {
          if (mode === "preview") setMode("split");
          requestAnimationFrame(() => editorRef.current?.openSearch());
        }}
        json={isJson && loaded ? { problem: liveJson } : null}
        onGotoJson={(p) => editorRef.current?.gotoLine(p.line, p.col)}
        uploading={uploading}
        saving={saving}
        dirty={dirty}
        loaded={!!loaded}
        showHistory={!secret}
        onHistory={() => onOpenHistory(path)}
        onSave={saveNow}
        onExit={onExit}
      />

      {secret ? <ProtectedEditNotice /> : null}
      {missing ? <MissingFileAlert path={path} secret={secret} /> : null}
      {conflict ? (
        <ConflictAlert
          conflict={conflict}
          mine={liveText}
          showDiff={showDiff}
          onToggleDiff={() => setShowDiff((s) => !s)}
          onOverwrite={() => void overwrite()}
          onReloadTheirs={() => void reloadTheirs()}
          onCopyMine={() => void copyMine()}
        />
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
                onSave={saveNow}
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
        {showPreview ? <EditorPreview ref={previewRef} path={path} isMd={isMd} text={liveText} /> : null}
      </div>

      <JsonErrorDialog
        problem={jsonDialog}
        onClose={() => setJsonDialog(null)}
        onGoto={(p) => requestAnimationFrame(() => editorRef.current?.gotoLine(p.line, p.col))}
        onSaveAnyway={() => void doSave(true)}
      />
    </div>
  );
}
