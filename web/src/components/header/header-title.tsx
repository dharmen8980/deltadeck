"use client";

import { Fragment } from "react";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import type { FileInfo } from "@/lib/api";
import { formatBytes, formatRelative, formatTime } from "@/lib/files/format";
import { crumbsOf, viewerHref } from "@/lib/files/paths";
import { cn } from "@/lib/utils";

interface HeaderTitleProps {
  rootName: string;
  path: string;
  file: FileInfo | null;
  isDir: boolean;
  /** the open file has unsaved edits (a dot after its name) */
  unsaved: boolean;
  onFolder: (path: string) => void;
}

/** Breadcrumbs of the open path (folders show in the tree) and a line about the file or folder. */
export function HeaderTitle({ rootName, path, file, isDir, unsaved, onFolder }: HeaderTitleProps) {
  const crumbs = crumbsOf(path);
  const last = crumbs.length - 1;
  return (
    <div className="flex min-w-0 flex-1 flex-col justify-center">
      <Breadcrumb className="min-w-0">
        <BreadcrumbList className="flex-nowrap overflow-hidden text-sm">
          <BreadcrumbItem className="shrink-0">
            {crumbs.length ? (
              <BreadcrumbLink asChild>
                <a
                  href={viewerHref("")}
                  onClick={(e) => {
                    e.preventDefault();
                    onFolder("");
                  }}
                >
                  {rootName || "root"}
                </a>
              </BreadcrumbLink>
            ) : (
              <BreadcrumbPage>{rootName || "root"}</BreadcrumbPage>
            )}
          </BreadcrumbItem>
          {crumbs.map((c, i) => (
            <Fragment key={c.path}>
              <BreadcrumbSeparator />
              <BreadcrumbItem className={cn("min-w-0", i === last ? "shrink" : "shrink-[2]")}>
                {i === last ? (
                  <BreadcrumbPage className="truncate font-medium" title={c.path}>
                    {c.name}
                    {unsaved ? (
                      <span className="ml-1.5 inline-block size-2 rounded-full bg-amber-500 align-middle" role="img" aria-label="Unsaved changes" />
                    ) : null}
                  </BreadcrumbPage>
                ) : (
                  <BreadcrumbLink asChild>
                    <a
                      href={viewerHref(c.path)}
                      className="truncate"
                      title={`Show ${c.path} in the tree`}
                      onClick={(e) => {
                        e.preventDefault();
                        onFolder(c.path);
                      }}
                    >
                      {c.name}
                    </a>
                  </BreadcrumbLink>
                )}
              </BreadcrumbItem>
            </Fragment>
          ))}
        </BreadcrumbList>
      </Breadcrumb>
      {file ? (
        <div className="truncate text-xs text-muted-foreground" title={formatTime(file.mtime)}>
          {formatBytes(file.size)} · modified {formatTime(file.mtime)} ({formatRelative(file.mtime)})
        </div>
      ) : isDir ? (
        <div className="text-xs text-muted-foreground">Folder</div>
      ) : null}
    </div>
  );
}
