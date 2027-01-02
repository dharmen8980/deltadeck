"use client";

import { useCallback, useMemo, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import type { ConfirmState, MoveState, NameState } from "@/hooks/editor/file-ops-types";
import { useFileOpsActions } from "@/hooks/editor/use-file-ops-actions";
import type { AppConfig, TreeResponse } from "@/lib/api";
import { copyWithToast } from "@/lib/util/clipboard";
import { COMMON_MESSAGES } from "@/lib/messages/common";
import { editMaxBytes } from "@/lib/edit/edit-api";
import { foldName, nameRules } from "@/lib/edit/name-rules";
import { dropMovePlan, duplicateName } from "@/lib/edit/file-ops-plan";
import { basename, dirname } from "@/lib/files/paths";
import { useReturnFocus } from "@/lib/layout/return-focus";
import { EditOpsContext, type EditOps } from "../edit-context";
import { HistorySheet } from "../history-sheet";
import { TrashSheet } from "../trash-sheet";
import { MoveDialog } from "./move-dialog";
import { NameDialog } from "./name-dialog";

export interface FileOpsProviderProps {
  /** false: provide no actions and render nothing extra (read-only viewer) */
  enabled: boolean;
  config: AppConfig | null;
  tree: TreeResponse | null;
  repoPrefix: string;
  refresh: () => Promise<void>;
  /** `from` was moved to `to` (follow the open document / editor) */
  onMoved: (from: string, to: string) => void;
  /** `path` went to the trash */
  onRemoved: (path: string) => void;
  /** a file or folder was created through the UI */
  onCreated: (path: string, isDir: boolean) => void;
  /** open a path in the viewer */
  onOpen: (path: string) => void;
  /** does the editor hold unsaved changes for this path (or anything under it)? */
  hasUnsaved: (path: string) => boolean;
  /** the editor's current text for `path`, if it is open */
  editorText: (path: string) => string | null;
  children: ReactNode;
}

export function FileOpsProvider(props: FileOpsProviderProps) {
  const { enabled, tree, repoPrefix, refresh, onMoved, onRemoved, onCreated, onOpen, hasUnsaved, editorText } = props;
  const config = useMemo<AppConfig>(
    () => props.config ?? { root_name: "", repo_prefix: "", search_max_bytes: 0, version: 0 },
    [props.config],
  );
  const rules = useMemo(() => nameRules(props.config), [props.config]);
  const [nameState, setNameState] = useState<NameState | null>(null);
  const [busy, setBusy] = useState(false);
  const [moveState, setMoveState] = useState<MoveState | null>(null);
  const [confirm, setConfirm] = useState<ConfirmState | null>(null);
  const [historyPath, setHistoryPath] = useState<string | null>(null);
  const [trashOpen, setTrashOpen] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const uploadDir = useRef("");
  const nameFocus = useReturnFocus(!!nameState);
  const moveFocus = useReturnFocus(!!moveState);
  const confirmFocus = useReturnFocus(!!confirm);
  const getCurrentText = useCallback(() => (historyPath ? editorText(historyPath) : null), [historyPath, editorText]);

  // Existing names (folded) for collision hints; the server stays authoritative.
  const existing = useMemo(() => {
    const s = new Set<string>();
    for (const f of tree?.files ?? []) s.add(foldName(f.path));
    for (const d of tree?.dirs ?? []) if (d) s.add(foldName(d));
    return s;
  }, [tree]);
  const allDirs = useMemo(() => ["", ...(tree?.dirs ?? []).filter(Boolean)].sort((a, b) => a.localeCompare(b)), [tree]);

  const { doMove, doUpload, doRemove, submitName } = useFileOpsActions({
    config,
    rules,
    refresh,
    onMoved,
    onRemoved,
    onCreated,
    onOpen,
    setConfirm,
    setNameState,
    setBusy,
  });

  const openPicker = useCallback((dir: string) => {
    uploadDir.current = dir;
    fileInput.current?.click();
  }, []);

  const ops = useMemo<EditOps>(
    () => ({
      config,
      rules,
      tree,
      newFile: (dir) => setNameState({ mode: "newFile", dir, value: "untitled.md" }),
      newFolder: (dir) => setNameState({ mode: "newFolder", dir, value: "new-folder" }),
      upload: (dir, files) => {
        if (files && files.length) void doUpload(dir, files);
        else openPicker(dir);
      },
      rename: (path, isDir) => setNameState({ mode: "rename", dir: dirname(path), path, isDir, value: basename(path) }),
      moveTo: (path, isDir) => setMoveState({ path, isDir, target: null }),
      dropMove: (from, toDir, isDir) => {
        const plan = dropMovePlan(from, toDir, isDir);
        if (plan.kind === "same") return;
        if (plan.kind === "into-self") {
          toast.error("A folder cannot be moved into itself");
          return;
        }
        const to = plan.to;
        setConfirm({
          title: `Move ${basename(from)}?`,
          description: (
            <>
              Move <code className="text-xs">{from}</code> into <code className="text-xs">{toDir || COMMON_MESSAGES.rootFolder}</code>? Links
              inside other documents are not updated.
            </>
          ),
          label: "Move",
          run: () => void doMove(from, to, { isDir }),
        });
      },
      duplicate: (path) => {
        const candidate = duplicateName(path, (p) => existing.has(foldName(p)));
        setNameState({ mode: "duplicate", dir: dirname(path), path, value: candidate });
      },
      copyPath: (path) => {
        const text = `${repoPrefix}${path}`;
        void copyWithToast(text, COMMON_MESSAGES.pathCopied, text);
      },
      remove: (path, isDir) => {
        const unsaved = hasUnsaved(path);
        setConfirm({
          title: `Delete ${basename(path)}?`,
          description: (
            <>
              {isDir ? "The folder and everything in it" : <code className="text-xs">{path}</code>} will be moved to the Trash. You can
              restore it from Trash (sidebar, bottom).
              {unsaved ? <strong className="mt-2 block text-destructive">Unsaved changes in the editor will be lost.</strong> : null}
            </>
          ),
          label: "Move to Trash",
          destructive: true,
          run: () => void doRemove(path),
        });
      },
      openHistory: (path) => setHistoryPath(path),
      openTrash: () => setTrashOpen(true),
    }),
    [config, rules, tree, doUpload, openPicker, doMove, doRemove, existing, repoPrefix, hasUnsaved],
  );

  if (!enabled) return <EditOpsContext.Provider value={null}>{props.children}</EditOpsContext.Provider>;

  return (
    <EditOpsContext.Provider value={ops}>
      {props.children}

      <input
        ref={fileInput}
        type="file"
        multiple
        hidden
        accept={config.upload_ext?.length ? config.upload_ext.map((e) => `.${e.replace(/^\./, "")}`).join(",") : undefined}
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = "";
          if (files.length) void doUpload(uploadDir.current, files);
        }}
      />

      <NameDialog
        state={nameState}
        setState={setNameState}
        busy={busy}
        rules={rules}
        existing={existing}
        onSubmit={() => void submitName(nameState)}
        onCloseAutoFocus={nameFocus}
      />
      <MoveDialog
        state={moveState}
        setState={setMoveState}
        allDirs={allDirs}
        onMove={(from, to, isDir) => void doMove(from, to, { isDir })}
        onCloseAutoFocus={moveFocus}
      />

      <ConfirmDialog
        open={!!confirm}
        onOpenChange={(o) => !o && setConfirm(null)}
        onCloseAutoFocus={confirmFocus}
        title={confirm?.title}
        description={confirm?.description}
        descriptionAsBlock
        action={confirm?.label}
        actionVariant={confirm?.destructive ? "destructive" : "default"}
        onAction={() => confirm?.run()}
      />

      <HistorySheet
        path={historyPath ?? ""}
        open={historyPath !== null}
        onOpenChange={(o) => !o && setHistoryPath(null)}
        getCurrentText={getCurrentText}
        maxBytes={editMaxBytes(config)}
        hasUnsaved={() => (historyPath ? hasUnsaved(historyPath) : false)}
      />
      <TrashSheet
        open={trashOpen}
        onOpenChange={setTrashOpen}
        rules={rules}
        onRestored={(path) => {
          refresh();
          toast.success("Restored from Trash", { description: path, action: { label: COMMON_MESSAGES.open, onClick: () => onOpen(path) } });
        }}
        onUndoMove={(from, to) => doMove(from, to, { undo: true })}
      />
    </EditOpsContext.Provider>
  );
}
