"use client";

import { CheckIcon, ListPlusIcon } from "lucide-react";
import { SidebarMenuAction, SidebarMenuButton, SidebarMenuItem } from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import { AppLink } from "@/components/common/app-link";
import { FileKindIcon } from "@/components/file-icon";
import type { FileKind } from "@/lib/api";
import type { SummaryDetail } from "@/lib/changes/summary-detail";
import type { FeedItem } from "@/lib/changes/whats-new";
import { formatRelative } from "@/lib/files/format";
import { IGNORED_CLASS, IGNORED_NOTE } from "@/lib/files/tree";
import { cn } from "@/lib/utils";
import { SummaryText } from "./change-summary";

/** One file of the What's new list: name, folder, when, the summary, and its row actions. */
export function FeedRow({
  item,
  detail,
  badge,
  active,
  ignored,
  activeClassName,
  onOpen,
  onMarkSeen,
  onAddToBasket,
  observe,
}: {
  item: FeedItem;
  detail: SummaryDetail | null;
  badge: { text: string; title: string } | null;
  active: boolean;
  /** git ignores it: dimmed */
  ignored: boolean;
  activeClassName?: string;
  onOpen: (path: string) => void;
  onMarkSeen?: (path: string) => void;
  onAddToBasket?: (item: FeedItem) => void;
  observe: (el: HTMLElement | null) => (() => void) | undefined;
}) {
  const when = item.mtime ? formatRelative(item.mtime) : null;
  return (
    <SidebarMenuItem ref={observe} data-feed-path={item.path}>
      <SidebarMenuButton
        asChild
        size="sm"
        isActive={active}
        className={cn("h-auto items-start py-1.5", onAddToBasket ? "pr-13" : onMarkSeen && "pr-7", activeClassName, ignored && IGNORED_CLASS)}
      >
        <AppLink
          path={item.path}
          title={`${item.path}${ignored ? ` · ${IGNORED_NOTE}` : ""}${when ? ` · changed ${when}` : ""}${detail ? `: ${detail.text}` : ""}`}
          onOpen={() => onOpen(item.path)}
        >
          <FileKindIcon kind={item.kind as FileKind} className="mt-0.5 text-muted-foreground" />
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="flex items-baseline gap-2">
              {badge ? (
                <span className="shrink-0 font-mono text-[10px] font-semibold text-amber-700 dark:text-amber-400" title={badge.title}>
                  {badge.text}
                </span>
              ) : null}
              <span className="min-w-0 flex-1 truncate font-medium">{item.name}</span>
              {when ? <span className="shrink-0 text-[10px] text-muted-foreground">{when}</span> : null}
            </span>
            {item.dir ? <span className="truncate text-[11px] text-muted-foreground">{item.dir}</span> : null}
            <span className="text-[11px] text-sky-800/80 dark:text-sky-300/80">
              {detail ? <SummaryText detail={detail} /> : <Skeleton className="mt-0.5 h-3 w-28" />}
            </span>
          </span>
        </AppLink>
      </SidebarMenuButton>
      {onMarkSeen ? (
        <SidebarMenuAction
          showOnHover
          className="top-1.5"
          onClick={() => onMarkSeen(item.path)}
          aria-label={`Mark ${item.name} as seen`}
          title="Mark as seen"
        >
          <CheckIcon />
        </SidebarMenuAction>
      ) : null}
      {onAddToBasket ? (
        <SidebarMenuAction
          showOnHover
          className={cn("top-1.5", onMarkSeen && "right-7")}
          onClick={() => onAddToBasket(item)}
          aria-label={`Add the changes in ${item.name} to the review basket`}
          title="Add all changes to the review basket"
        >
          <ListPlusIcon />
        </SidebarMenuAction>
      ) : null}
    </SidebarMenuItem>
  );
}
