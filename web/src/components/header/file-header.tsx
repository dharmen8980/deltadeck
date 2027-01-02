"use client";

import { CopyIcon, DownloadIcon, ExternalLinkIcon, PrinterIcon, SearchIcon } from "lucide-react";
import { TooltipButton } from "@/components/common/tooltip-button";
import { FileActionsMenu } from "@/components/header/file-actions-menu";
import { GitButtons } from "@/components/header/git-buttons";
import { EditToggle, LiveDot, ReadOnlyBadge } from "@/components/header/header-status";
import { HeaderTitle } from "@/components/header/header-title";
import { HistoryButtons } from "@/components/header/history-buttons";
import { PdfMenu } from "@/components/header/pdf-menu";
import { ReadingWidthMenu } from "@/components/header/reading-width-menu";
import { ThemeToggle } from "@/components/header/theme-toggle";
import { BasketMenu } from "@/components/review/basket-menu";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";
import type { EventsStatus } from "@/hooks/use-events";
import { rawUrl, type FileInfo } from "@/lib/api";
import { isMacPlatform } from "@/lib/keys/keys";
import { COMMON_MESSAGES } from "@/lib/messages/common";
import type { GitHeaderState } from "@/lib/shell/git-header";
import { copyWithToast } from "@/lib/util/clipboard";

export interface FileHeaderProps {
  rootName: string;
  repoPrefix: string;
  path: string;
  file: FileInfo | null;
  isDir: boolean;
  liveStatus: EventsStatus;
  onFolder: (path: string) => void;
  onSearch: () => void;
  /** Tier 3 editing (all optional; absent means the read-only header). */
  editEnabled?: boolean;
  /** editing is off for this folder: why ("" = started with --read-only) */
  readOnly?: string;
  editing?: boolean;
  dirty?: boolean;
  /** start editing the open file (only passed when it is editable) */
  onEdit?: () => void;
  /** leave the editor (prompts when there are unsaved changes) */
  onDone?: () => void;
  /** read-only git views of the open file (absent: git is off for this folder) */
  git?: GitHeaderState;
  /** served by the desktop app (its shortcuts for Back / Forward) */
  desktop?: boolean;
}

export function FileHeader({
  rootName,
  repoPrefix,
  path,
  file,
  isDir,
  liveStatus,
  onFolder,
  onSearch,
  editEnabled = false,
  readOnly,
  editing = false,
  dirty = false,
  onEdit,
  onDone,
  git,
  desktop = false,
}: FileHeaderProps) {
  // the header only renders once the config has loaded, in the browser
  const mac = isMacPlatform();

  const copyPath = async () => {
    const text = `${repoPrefix}${path}`;
    await copyWithToast(text, COMMON_MESSAGES.pathCopied, text);
  };

  const inline = file && (file.kind === "image" || file.kind === "pdf");
  // Protected (deny-list) files are shown as read-only text only: no raw link, PDF or print.
  const protectedFile = file?.hidden === "deny";
  const doc = !protectedFile && (file?.kind === "markdown" || file?.kind === "docx");

  return (
    <header className="no-print sticky top-0 z-20 flex h-14 shrink-0 items-center gap-2 border-b bg-background/95 px-3 backdrop-blur">
      <SidebarTrigger />
      <Separator orientation="vertical" className="mr-1 h-5!" />
      <HistoryButtons mac={mac} desktop={desktop} />
      <HeaderTitle rootName={rootName} path={path} file={file} isDir={isDir} unsaved={editing && dirty} onFolder={onFolder} />

      <div className="flex shrink-0 items-center gap-0.5">
        <BasketMenu />
        {readOnly !== undefined ? <ReadOnlyBadge readOnly={readOnly} /> : null}
        <EditToggle editing={editing} onEdit={onEdit} onDone={onDone} mac={mac} desktop={desktop} />
        <LiveDot status={liveStatus} />
        {git ? <GitButtons git={git} /> : null}
        {path ? (
          <TooltipButton label="Copy path" onClick={copyPath}>
            <CopyIcon />
          </TooltipButton>
        ) : null}
        {file && !protectedFile ? (
          <TooltipButton label={inline ? "Open raw file in a new tab" : "Download raw file"} asChild>
            {inline ? (
              <a href={rawUrl(file.path)} target="_blank" rel="noreferrer noopener">
                <ExternalLinkIcon />
              </a>
            ) : (
              <a href={rawUrl(file.path)} download={file.name}>
                <DownloadIcon />
              </a>
            )}
          </TooltipButton>
        ) : null}
        {file && !protectedFile && (file.kind === "markdown" || file.kind === "mermaid" || file.kind === "docx") ? <PdfMenu key={file.path} file={file} /> : null}
        {doc && !editing ? <ReadingWidthMenu /> : null}
        {doc ? (
          <TooltipButton label="Print" onClick={() => window.print()}>
            <PrinterIcon />
          </TooltipButton>
        ) : null}
        {/* The server refuses file operations on protected and ignore-list paths. */}
        {editEnabled && file?.hidden !== "deny" && file?.hidden !== "ignore" ? (
          <FileActionsMenu path={path} isDir={isDir} isFile={!!file} />
        ) : null}
        <ThemeToggle />
        <Button variant="outline" size="sm" className="ml-1 gap-2 text-muted-foreground" onClick={onSearch}>
          <SearchIcon />
          <span className="hidden md:inline">Search</span>
          <kbd className="pointer-events-none hidden rounded border bg-muted px-1.5 font-mono text-[10px] md:inline">
            ⌘K
          </kbd>
        </Button>
      </div>
    </header>
  );
}
