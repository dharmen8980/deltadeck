"use client";

import { useEffect, useReducer, useState } from "react";
import { ArrowLeftIcon, CheckCheckIcon, SparklesIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SidebarGroup, SidebarGroupContent, SidebarMenu } from "@/components/ui/sidebar";
import { SkeletonStack } from "@/components/common/states";
import { basketKind } from "@/components/review/basket-context";
import type { FeedSource } from "@/hooks/changes/use-changes-source";
import { useVisibleRows } from "@/hooks/use-visible-rows";
import { summaryDetail, type SummaryDetail } from "@/lib/changes/summary-detail";
import type { FeedItem, FeedModeId } from "@/lib/changes/whats-new";
import { useGitIgnored } from "@/lib/hiding/git-ignored";
import { FeedRow } from "./feed-row";

/**
 * The What's new panel (a view of the sidebar): one list per source, newest first, with the
 * banner's summary per row, computed lazily for the rows on screen.
 */
export function WhatsNewPanel({
  sources,
  activePath,
  activeClassName,
  onOpen,
  onClose,
}: {
  sources: FeedSource[];
  activePath: string;
  activeClassName?: string;
  onOpen: (path: string) => void;
  onClose: () => void;
}) {
  const [modeId, setModeId] = useState<FeedModeId | null>(null);
  const source = sources.find((s) => s.id === modeId) ?? sources[0] ?? null;
  const { visible, observe } = useVisibleRows();
  const gitIgnored = useGitIgnored();
  const loader = source?.loader ?? null;
  const [, rerender] = useReducer((n: number) => n + 1, 0);
  useEffect(() => loader?.subscribe(rerender), [loader]);

  // A mode that is not live (git status) refreshes when it is shown.
  const onShow = source?.onShow;
  const shownId = source?.id;
  useEffect(() => {
    if (shownId) onShow?.();
  }, [shownId, onShow]);

  // Queue the summaries of the rows on screen, top first; cached ones are skipped.
  const items = source?.items;
  const loadSummary = source?.loadSummary;
  useEffect(() => {
    if (!loader || !items || !loadSummary) return;
    loader.want(items.filter((i) => visible.has(i.path)).map((i) => ({ key: i.key, run: () => loadSummary(i) })));
  }, [loader, items, loadSummary, visible]);

  if (!source) return null;
  const open = source.open ?? onOpen;
  const rowDetail = (item: FeedItem): SummaryDetail | null => {
    if (source.detail) return source.detail(item);
    const summary = source.loader?.get(item.key);
    return summary ? summaryDetail(summary) : null;
  };
  const markOne = source.markSeen ? (p: string) => source.markSeen?.([p]) : undefined;
  const count = source.items.length;
  return (
    <SidebarGroup className="pt-1">
      <div className="flex items-center gap-1 pb-1">
        <Button variant="ghost" size="icon-sm" onClick={onClose} aria-label="Back to the files" title="Back to the files (w)">
          <ArrowLeftIcon />
        </Button>
        <h2 className="flex min-w-0 flex-1 items-center gap-1.5 text-sm font-medium">
          <SparklesIcon className="size-3.5 text-sky-600 dark:text-sky-400" aria-hidden />
          What&apos;s new
          {count ? <span className="text-xs font-normal text-muted-foreground">{count.toLocaleString()}</span> : null}
        </h2>
        {source.markAllSeen ? (
          <Button
            variant="ghost"
            size="xs"
            disabled={!count}
            onClick={() => source.markAllSeen?.()}
            title="Accept the current version of every file in this list"
          >
            <CheckCheckIcon /> Mark all as seen
          </Button>
        ) : null}
      </div>
      {sources.length > 1 ? (
        <div role="tablist" aria-label="List" className="mb-1 flex gap-1">
          {sources.map((s) => (
            <Button
              key={s.id}
              role="tab"
              aria-selected={s.id === source.id}
              variant={s.id === source.id ? "secondary" : "ghost"}
              size="xs"
              onClick={() => setModeId(s.id)}
            >
              {s.label}
              <span className="text-muted-foreground">{s.items.length}</span>
            </Button>
          ))}
        </div>
      ) : null}
      <SidebarGroupContent>
        {!source.ready ? (
          <SkeletonStack className="space-y-2 px-2 py-1" rows={["h-4 w-3/4", "h-4 w-2/3"]} />
        ) : count ? (
          <SidebarMenu className="gap-0.5">
            {source.items.map((item) => (
              <FeedRow
                key={item.path}
                item={item}
                detail={rowDetail(item)}
                badge={source.badge?.(item) ?? null}
                active={item.path === activePath}
                ignored={gitIgnored.has(item.path)}
                activeClassName={activeClassName}
                onOpen={open}
                onMarkSeen={markOne}
                onAddToBasket={source.addToBasket && basketKind(item.kind) ? source.addToBasket : undefined}
                observe={observe}
              />
            ))}
          </SidebarMenu>
        ) : (
          <p className="px-2 py-6 text-center text-xs text-muted-foreground">{source.emptyText}</p>
        )}
        {source.ready && source.note ? <p className="px-2 pt-2 text-[11px] text-muted-foreground">{source.note}</p> : null}
      </SidebarGroupContent>
    </SidebarGroup>
  );
}
