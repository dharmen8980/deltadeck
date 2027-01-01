"use client";

import { Fragment } from "react";
import { useTheme } from "next-themes";
import { toast } from "sonner";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CopyIcon,
  CopyPlusIcon,
  DownloadIcon,
  ExternalLinkIcon,
  FilePlusIcon,
  FolderInputIcon,
  FolderPlusIcon,
  GitCommitHorizontalIcon,
  GitCompareArrowsIcon,
  HistoryIcon,
  LockIcon,
  MonitorIcon,
  MoonIcon,
  MoreHorizontalIcon,
  MoveHorizontalIcon,
  PencilIcon,
  PencilLineIcon,
  PrinterIcon,
  SearchIcon,
  SunIcon,
  Trash2Icon,
  UploadIcon,
} from "lucide-react";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { TooltipButton } from "@/components/tooltip-button";
import { rawUrl, type FileInfo, type GitStatusCode } from "@/lib/api";
import type { GitViewMode } from "@/components/git/git-context";
import { formatBytes, formatRelative, formatTime } from "@/lib/files/format";
import { GIT_STATUS_WORDS } from "@/lib/git/git";
import { dirname, viewerHref } from "@/lib/files/paths";
import { useEditOps } from "@/components/edit/edit-context";
import { goBack, goForward, useHistoryNav } from "@/hooks/use-route";
import { shortcutLabel } from "@/lib/keys/app-keys";
import { isMacPlatform } from "@/lib/keys/keys";
import { PdfMenu } from "@/components/pdf-menu";
import type { EventsStatus } from "@/hooks/use-events";
import { BasketMenu } from "@/components/review/basket-menu";
import { copyText } from "@/lib/util/clipboard";
import { setReadingWidth, useReadingWidth } from "@/lib/prefs/layout-prefs";
import { READING_LABELS, READING_WIDTHS, parseReadingWidth } from "@/lib/layout/panel-size";
import { cn } from "@/lib/utils";
import { CODE_THEMES, CODE_THEME_LABELS, parseCodeTheme } from "@/lib/highlight/code-theme";
import { codeThemePref, useCodeTheme } from "@/lib/highlight/code-theme-pref";

function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const codeTheme = useCodeTheme();
  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger asChild>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon-sm" aria-label="Theme">
              <SunIcon className="dark:hidden" />
              <MoonIcon className="hidden dark:block" />
            </Button>
          </DropdownMenuTrigger>
        </TooltipTrigger>
        <TooltipContent>Theme</TooltipContent>
      </Tooltip>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel className="text-xs text-muted-foreground">Appearance</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={theme ?? "system"} onValueChange={setTheme}>
          <DropdownMenuRadioItem value="light">
            <SunIcon /> Light
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="dark">
            <MoonIcon /> Dark
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="system">
            <MonitorIcon /> System
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuLabel className="text-xs text-muted-foreground">Code theme</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={codeTheme} onValueChange={(v) => codeThemePref.set(parseCodeTheme(v))}>
          {CODE_THEMES.map((c) => (
            <DropdownMenuRadioItem key={c} value={c}>
              {CODE_THEME_LABELS[c]}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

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
  git?: {
    /** uncommitted status of the file, null when it is the same as in the last commit */
    status: GitStatusCode | null;
    mode: GitViewMode | null;
    canBlame: boolean;
    onMode: (m: GitViewMode | null) => void;
  };
  /** served by the desktop app (its shortcuts for Back / Forward) */
  desktop?: boolean;
}

/** Back / Forward through the files and places visited in this tab, like a browser's. */
function HistoryButtons({ mac, desktop }: { mac: boolean; desktop: boolean }) {
  const can = useHistoryNav();
  return (
    <div className="flex shrink-0 items-center">
      <TooltipButton label="Back" keys={shortcutLabel("back", mac, desktop)} disabled={!can.back} onClick={goBack}>
        <ArrowLeftIcon />
      </TooltipButton>
      <TooltipButton label="Forward" keys={shortcutLabel("forward", mac, desktop)} disabled={!can.forward} onClick={goForward}>
        <ArrowRightIcon />
      </TooltipButton>
    </div>
  );
}

/** Max width of the markdown / Word document column (saved, shared by all documents). */
function ReadingWidthMenu() {
  const width = useReadingWidth();
  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger asChild>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon-sm" aria-label="Reading width">
              <MoveHorizontalIcon />
            </Button>
          </DropdownMenuTrigger>
        </TooltipTrigger>
        <TooltipContent>Reading width</TooltipContent>
      </Tooltip>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel className="text-xs text-muted-foreground">Reading width</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={width} onValueChange={(v) => setReadingWidth(parseReadingWidth(v))}>
          {READING_WIDTHS.map((w) => (
            <DropdownMenuRadioItem key={w} value={w}>
              {READING_LABELS[w]}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Toggles of the git views: changes since the last commit, and blame. */
function GitButtons({ git }: { git: NonNullable<FileHeaderProps["git"]> }) {
  const compare = git.mode === "compare";
  const blame = git.mode === "blame";
  const word = git.status ? GIT_STATUS_WORDS[git.status] : null;
  return (
    <>
      <TooltipButton
        label={compare ? "Hide changes since the last commit" : `Changes since the last commit${word ? ` (${word})` : ""}`}
        aria-pressed={compare}
        className={cn("relative", compare && "bg-accent")}
        onClick={() => git.onMode(compare ? null : "compare")}
      >
        <GitCompareArrowsIcon />
        {git.status ? (
          <span className="absolute top-1 right-1 size-1.5 rounded-full bg-amber-500" aria-hidden />
        ) : null}
      </TooltipButton>
      {git.canBlame ? (
        <TooltipButton
          label={blame ? "Hide blame" : "Blame: who last changed each line"}
          aria-pressed={blame}
          className={cn(blame && "bg-accent")}
          onClick={() => git.onMode(blame ? null : "blame")}
        >
          <GitCommitHorizontalIcon />
        </TooltipButton>
      ) : null}
    </>
  );
}

/** "..." menu with the file-management actions for the open file, folder or root. */
function FileActionsMenu({ path, isDir, isFile }: { path: string; isDir: boolean; isFile: boolean }) {
  const ops = useEditOps();
  if (!ops) return null;
  const folder = isDir || !path ? path : dirname(path);
  const isRoot = !path;
  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger asChild>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon-sm" aria-label="File actions">
              <MoreHorizontalIcon />
            </Button>
          </DropdownMenuTrigger>
        </TooltipTrigger>
        <TooltipContent>File actions</TooltipContent>
      </Tooltip>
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
  const parts = path ? path.split("/") : [];
  const crumbs = parts.map((name, i) => ({ name, path: parts.slice(0, i + 1).join("/") }));
  const last = crumbs.length - 1;

  const copyPath = async () => {
    const text = `${repoPrefix}${path}`;
    if (await copyText(text)) toast.success("Path copied", { description: text });
    else toast.error("Could not copy to clipboard");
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
                      {editing && dirty ? (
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

      <div className="flex shrink-0 items-center gap-0.5">
        <BasketMenu />
        {readOnly !== undefined ? (
          <Badge
            variant="outline"
            className="mr-1 gap-1 text-muted-foreground"
            title={`Editing is off: ${readOnly || "this server was started with --read-only"}.`}
          >
            <LockIcon className="size-3" aria-hidden />
            <span className="sr-only lg:not-sr-only">Read-only</span>
          </Badge>
        ) : null}
        {editing ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button size="sm" variant="outline" className="mr-1" onClick={onDone}>
                Done
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              Done editing <span className="opacity-60">{shortcutLabel("done", mac, desktop)}</span>
            </TooltipContent>
          </Tooltip>
        ) : onEdit ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button size="sm" variant="outline" className="mr-1" onClick={onEdit}>
                <PencilIcon /> Edit
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              Edit <span className="opacity-60">{shortcutLabel("edit", mac, desktop)}</span>
            </TooltipContent>
          </Tooltip>
        ) : null}
        <Tooltip>
          <TooltipTrigger asChild>
            <span
              className={cn(
                "mx-1 inline-block size-2 rounded-full",
                liveStatus === "open" ? "bg-emerald-500" : liveStatus === "connecting" ? "bg-amber-400" : "bg-red-500",
              )}
              aria-label={`Live updates: ${liveStatus}`}
            />
          </TooltipTrigger>
          <TooltipContent>
            {liveStatus === "open" ? "Live updates connected" : liveStatus === "connecting" ? "Connecting..." : "Live updates disconnected, retrying"}
          </TooltipContent>
        </Tooltip>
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
