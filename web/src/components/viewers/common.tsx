"use client";

import type { ReactNode } from "react";
import { AlertTriangleIcon, DownloadIcon } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { rawUrl, type FileInfo } from "@/lib/api";

export interface ViewerProps {
  file: FileInfo;
  /** Increments when the file changed on disk; viewers refetch in place. */
  reloadKey: number;
}

// What the find bar says where there is no text to search (a "none" find source).
export const NO_FIND_PDF = "No text to search here: click into the PDF and use its own find";
export const NO_FIND_IMAGE = "No text to search in an image";
export const NO_FIND_BINARY = "No text to search: this file cannot be previewed";

export function ViewerError({
  title = "Could not display this file",
  message,
  file,
  children,
}: {
  title?: string;
  message: string;
  file?: FileInfo;
  children?: ReactNode;
}) {
  return (
    <div className="p-6">
      <Alert variant="destructive">
        <AlertTriangleIcon />
        <AlertTitle>{title}</AlertTitle>
        <AlertDescription>
          <p className="break-words">{message}</p>
          {children}
          {file ? (
            <Button asChild variant="outline" size="sm" className="mt-2">
              <a href={rawUrl(file.path)} download={file.name}>
                <DownloadIcon /> Download raw file
              </a>
            </Button>
          ) : null}
        </AlertDescription>
      </Alert>
    </div>
  );
}

/** Placeholder line widths: from 55% to just under 100%, varied so the lines look like text. */
const SKELETON_MIN_PCT = 55;
const SKELETON_STEP = 37;
const SKELETON_SPREAD_PCT = 45;

export function ViewerLoading({ lines = 10 }: { lines?: number }) {
  return (
    <div className="space-y-2 p-6" aria-busy="true" aria-label="Loading">
      <Skeleton className="h-7 w-1/3" />
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton key={i} className="h-4" style={{ width: `${SKELETON_MIN_PCT + ((i * SKELETON_STEP) % SKELETON_SPREAD_PCT)}%` }} />
      ))}
    </div>
  );
}
