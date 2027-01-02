"use client";

import { ClockIcon, FolderIcon } from "lucide-react";
import { AppLink } from "@/components/common/app-link";
import { FileKindIcon } from "@/components/file-icon";
import { Skeleton } from "@/components/ui/skeleton";
import type { TreeResponse } from "@/lib/api";
import { formatBytes, formatRelative, formatTime } from "@/lib/files/format";
import { IGNORED_CLASS, ignoredTitle, recentlyChanged, sortDirs, sortFiles, totalSize, type DirNode } from "@/lib/files/tree";
import { cn } from "@/lib/utils";

/** The root's overview: totals, its folders and files, and the recently changed files. */
export function HomeView({
  tree,
  root,
  rootName,
  onOpen,
}: {
  tree: TreeResponse | null;
  root: DirNode | null;
  rootName: string;
  onOpen: (p: string) => void;
}) {
  if (!tree || !root) {
    return (
      <div className="mx-auto max-w-5xl space-y-3 p-6">
        <Skeleton className="h-8 w-64" />
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-20" />
          ))}
        </div>
      </div>
    );
  }
  const recent = recentlyChanged(tree.files);
  const total = totalSize(tree.files);
  return (
    <div className="mx-auto max-w-5xl space-y-8 p-4 md:p-8">
      <div>
        <h1 className="text-2xl font-semibold">{rootName}</h1>
        <p className="text-sm text-muted-foreground">
          {tree.files.length} files, {tree.dirs.length} folders, {formatBytes(total)}. Press{" "}
          <kbd className="rounded border bg-muted px-1 font-mono text-xs">/</kbd> or{" "}
          <kbd className="rounded border bg-muted px-1 font-mono text-xs">⌘K</kbd> to search.
        </p>
      </div>
      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">Folders</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {sortDirs(root.dirs, "name").map((d) => (
            <AppLink
              key={d.path}
              path={d.path}
              onOpen={() => onOpen(d.path)}
              className={cn("flex items-center gap-3 rounded-lg border p-3 transition-colors hover:bg-muted", d.ignored && IGNORED_CLASS)}
              {...ignoredTitle(d)}
            >
              <FolderIcon className="size-5 shrink-0 text-muted-foreground" />
              <div className="min-w-0">
                <div className="truncate font-medium">{d.name}</div>
                <div className="text-xs text-muted-foreground">
                  {d.fileCount} files{d.mtime ? ` · ${formatRelative(d.mtime)}` : ""}
                </div>
              </div>
            </AppLink>
          ))}
          {sortFiles(root.files, "name").map((f) => (
            <AppLink
              key={f.path}
              path={f.path}
              onOpen={() => onOpen(f.path)}
              className={cn("flex items-center gap-3 rounded-lg border p-3 transition-colors hover:bg-muted", f.ignored && IGNORED_CLASS)}
              {...ignoredTitle(f)}
            >
              <FileKindIcon kind={f.kind} className="size-5 shrink-0 text-muted-foreground" />
              <div className="min-w-0">
                <div className="truncate font-medium">{f.name}</div>
                <div className="text-xs text-muted-foreground">{formatBytes(f.size)}</div>
              </div>
            </AppLink>
          ))}
        </div>
      </section>
      <section>
        <h2 className="mb-3 flex items-center gap-1.5 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          <ClockIcon className="size-4" /> Recently changed
        </h2>
        <ul className="divide-y rounded-lg border">
          {recent.map((f) => (
            <li key={f.path}>
              <AppLink
                path={f.path}
                onOpen={() => onOpen(f.path)}
                className={cn("flex items-center gap-3 px-3 py-2 text-sm hover:bg-muted", f.ignored && IGNORED_CLASS)}
                {...ignoredTitle(f)}
              >
                <FileKindIcon kind={f.kind} className="size-4 shrink-0 text-muted-foreground" />
                <span className="min-w-0 flex-1 truncate">{f.path}</span>
                <span className="shrink-0 text-xs text-muted-foreground" title={formatTime(f.mtime)}>
                  {formatRelative(f.mtime)}
                </span>
              </AppLink>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
