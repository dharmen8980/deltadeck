"use client";

import { FolderIcon } from "lucide-react";
import { AppLink } from "@/components/common/app-link";
import { FileKindIcon } from "@/components/file-icon";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatBytes, formatTime } from "@/lib/files/format";
import { IGNORED_CLASS, ignoredTitle, sortDirs, sortFiles, type DirNode, type SortMode } from "@/lib/files/tree";
import { cn } from "@/lib/utils";

/** A folder's own folders and files as a table (name, size, modified). */
export function FolderView({ node, sort, onOpen }: { node: DirNode; sort: SortMode; onOpen: (p: string) => void }) {
  const dirs = sortDirs(node.dirs, sort);
  const files = sortFiles(node.files, sort);
  return (
    <div className="mx-auto max-w-5xl p-4 md:p-6">
      <h1 className="mb-4 flex items-center gap-2 text-xl font-semibold">
        <FolderIcon className="size-5 text-muted-foreground" /> {node.path || node.name}
        <span className="text-sm font-normal text-muted-foreground">({node.fileCount} files)</span>
      </h1>
      <div className="overflow-hidden rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead className="w-28 text-right">Size</TableHead>
              <TableHead className="w-48">Modified</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {dirs.map((d) => (
              <TableRow key={d.path} className={cn(d.ignored && IGNORED_CLASS)} {...ignoredTitle(d)}>
                <TableCell>
                  <AppLink path={d.path} onOpen={() => onOpen(d.path)} className="flex items-center gap-2 hover:underline">
                    <FolderIcon className="size-4 text-muted-foreground" /> {d.name}/
                  </AppLink>
                </TableCell>
                <TableCell className="text-right text-muted-foreground">{d.fileCount} files</TableCell>
                <TableCell className="text-muted-foreground">{d.mtime ? formatTime(d.mtime) : ""}</TableCell>
              </TableRow>
            ))}
            {files.map((f) => (
              <TableRow key={f.path} className={cn(f.ignored && IGNORED_CLASS)} {...ignoredTitle(f)}>
                <TableCell>
                  <AppLink path={f.path} onOpen={() => onOpen(f.path)} className="flex items-center gap-2 hover:underline">
                    <FileKindIcon kind={f.kind} className="size-4 text-muted-foreground" /> {f.name}
                  </AppLink>
                </TableCell>
                <TableCell className="text-right text-muted-foreground tabular-nums">{formatBytes(f.size)}</TableCell>
                <TableCell className="text-muted-foreground">{formatTime(f.mtime)}</TableCell>
              </TableRow>
            ))}
            {!dirs.length && !files.length ? (
              <TableRow>
                <TableCell colSpan={3} className="text-center text-muted-foreground">
                  This folder is empty.
                </TableCell>
              </TableRow>
            ) : null}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
