"use client";

import type { ReactNode } from "react";
import {
  CopyIcon,
  CopyPlusIcon,
  FilePlusIcon,
  FolderInputIcon,
  FolderPlusIcon,
  HistoryIcon,
  PencilLineIcon,
  Trash2Icon,
  UploadIcon,
  type LucideIcon,
} from "lucide-react";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import type { EditOps } from "@/components/editor/edit-context";
import { HideItem, type HidingCtx } from "@/components/hiding/hide-menu";
import { dirname } from "@/lib/files/paths";
import { copyWithToast } from "@/lib/util/clipboard";
import { COMMON_MESSAGES } from "@/lib/messages/common";

const SEPARATOR = "separator";
type MenuAction = { icon: LucideIcon; label: string; run: () => void; destructive?: boolean } | typeof SEPARATOR;

/** A right-click menu: the row's path as its label, the actions, then `extra` (Hide) after a separator. */
function TreeMenu({ label, actions, extra, children }: { label: string; actions: MenuAction[]; extra?: ReactNode; children: ReactNode }) {
  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>{children}</ContextMenuTrigger>
      <ContextMenuContent className="min-w-48">
        <ContextMenuLabel className="truncate text-xs text-muted-foreground">{label}</ContextMenuLabel>
        {actions.map((a, i) =>
          a === SEPARATOR ? (
            <ContextMenuSeparator key={i} />
          ) : (
            <ContextMenuItem key={a.label} variant={a.destructive ? "destructive" : undefined} onSelect={a.run}>
              <a.icon />
              {` ${a.label}`}
            </ContextMenuItem>
          ),
        )}
        {extra ? (
          <>
            <ContextMenuSeparator />
            {extra}
          </>
        ) : null}
      </ContextMenuContent>
    </ContextMenu>
  );
}

function fileActions(ops: EditOps, path: string): MenuAction[] {
  const dir = dirname(path);
  return [
    { icon: PencilLineIcon, label: "Rename...", run: () => ops.rename(path, false) },
    { icon: FolderInputIcon, label: "Move to...", run: () => ops.moveTo(path, false) },
    { icon: CopyPlusIcon, label: "Duplicate...", run: () => ops.duplicate(path) },
    { icon: CopyIcon, label: "Copy path", run: () => ops.copyPath(path) },
    { icon: HistoryIcon, label: "Version history", run: () => ops.openHistory(path) },
    SEPARATOR,
    { icon: FilePlusIcon, label: "New file here", run: () => ops.newFile(dir) },
    { icon: FolderPlusIcon, label: "New folder here", run: () => ops.newFolder(dir) },
    { icon: UploadIcon, label: "Upload here...", run: () => ops.upload(dir) },
    SEPARATOR,
    { icon: Trash2Icon, label: "Delete...", run: () => ops.remove(path, false), destructive: true },
  ];
}

function folderActions(ops: EditOps, path: string): MenuAction[] {
  const create: MenuAction[] = [
    { icon: FilePlusIcon, label: "New file", run: () => ops.newFile(path) },
    { icon: FolderPlusIcon, label: "New folder", run: () => ops.newFolder(path) },
    { icon: UploadIcon, label: "Upload files...", run: () => ops.upload(path) },
  ];
  if (!path) return create; // the root folder
  return [
    ...create,
    SEPARATOR,
    { icon: PencilLineIcon, label: "Rename...", run: () => ops.rename(path, true) },
    { icon: FolderInputIcon, label: "Move to...", run: () => ops.moveTo(path, true) },
    { icon: CopyIcon, label: "Copy path", run: () => ops.copyPath(path) },
    SEPARATOR,
    { icon: Trash2Icon, label: "Delete...", run: () => ops.remove(path, true), destructive: true },
  ];
}

/** A folder's file operations ("" is the root folder). */
export function FolderMenu({ ops, path, extra, children }: { ops: EditOps; path: string; extra?: ReactNode; children: ReactNode }) {
  return (
    <TreeMenu label={path || "Root folder"} actions={folderActions(ops, path)} extra={extra}>
      {children}
    </TreeMenu>
  );
}

/** A tree row's right-click menu: file operations when editing (plus Hide when hiding is on);
 * read-only, Copy path and Hide when hiding is on; else no menu. */
export function RowMenu({
  ops,
  hiding,
  path,
  isDir,
  children,
}: {
  ops: EditOps | null;
  hiding: HidingCtx | null;
  path: string;
  isDir: boolean;
  children: ReactNode;
}) {
  const hide = hiding ? <HideItem hiding={hiding} path={path} /> : null;
  if (ops && isDir) return <FolderMenu ops={ops} path={path} extra={hide}>{children}</FolderMenu>;
  if (ops) {
    return (
      <TreeMenu label={path} actions={fileActions(ops, path)} extra={hide}>
        {children}
      </TreeMenu>
    );
  }
  if (!hide) return children;
  const copy = () => void copyWithToast(path, COMMON_MESSAGES.pathCopied, path);
  return (
    <TreeMenu label={path} actions={[{ icon: CopyIcon, label: "Copy path", run: copy }]} extra={hide}>
      {children}
    </TreeMenu>
  );
}
