"use client";

import {
  CopyIcon,
  CopyPlusIcon,
  FilePlusIcon,
  FolderInputIcon,
  FolderPlusIcon,
  HistoryIcon,
  MoreHorizontalIcon,
  PencilLineIcon,
  Trash2Icon,
  UploadIcon,
} from "lucide-react";
import { TooltipButton } from "@/components/common/tooltip-button";
import { useEditOps } from "@/components/editor/edit-context";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { folderOf } from "@/lib/files/paths";

/** "..." menu with the file-management actions for the open file, folder or root. */
export function FileActionsMenu({ path, isDir, isFile }: { path: string; isDir: boolean; isFile: boolean }) {
  const ops = useEditOps();
  if (!ops) return null;
  const folder = folderOf(path, isDir);
  const isRoot = !path;
  return (
    <DropdownMenu>
      <TooltipButton label="File actions" trigger={DropdownMenuTrigger}>
        <MoreHorizontalIcon />
      </TooltipButton>
      <DropdownMenuContent align="end" className="min-w-52">
        <DropdownMenuLabel className="truncate text-xs text-muted-foreground">
          {isRoot ? "Root folder" : isDir ? `Folder: ${path}` : path}
        </DropdownMenuLabel>
        <DropdownMenuItem onSelect={() => ops.newFile(folder)}>
          <FilePlusIcon /> New file{isFile ? " here" : ""}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => ops.newFolder(folder)}>
          <FolderPlusIcon /> New folder{isFile ? " here" : ""}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => ops.upload(folder)}>
          <UploadIcon /> Upload files{isFile ? " here" : ""}...
        </DropdownMenuItem>
        {!isRoot && (isFile || isDir) ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => ops.rename(path, isDir)}>
              <PencilLineIcon /> Rename...
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => ops.moveTo(path, isDir)}>
              <FolderInputIcon /> Move to...
            </DropdownMenuItem>
            {isFile ? (
              <DropdownMenuItem onSelect={() => ops.duplicate(path)}>
                <CopyPlusIcon /> Duplicate...
              </DropdownMenuItem>
            ) : null}
            <DropdownMenuItem onSelect={() => ops.copyPath(path)}>
              <CopyIcon /> Copy path
            </DropdownMenuItem>
            {isFile ? (
              <DropdownMenuItem onSelect={() => ops.openHistory(path)}>
                <HistoryIcon /> Version history
              </DropdownMenuItem>
            ) : null}
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={() => ops.remove(path, isDir)}>
              <Trash2Icon /> Delete...
            </DropdownMenuItem>
          </>
        ) : null}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => ops.openTrash()}>
          <Trash2Icon /> Open Trash
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
