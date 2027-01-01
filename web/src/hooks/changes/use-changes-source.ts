"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { addWithToast, symbolsOf, useBasket } from "@/components/review/basket-context";
import { api, ApiError, HTTP, type TreeResponse } from "@/lib/api";
import { hasLineMarks, isMarkdownText, isTracked, trackedMax } from "@/lib/changes/change-rules";
import { FEED_DIFF_TIMEOUT_MS } from "@/lib/changes/constants";
import type { SummaryDetail } from "@/lib/changes/summary-detail";
import {
  changedItems,
  createSummaryLoader,
  loadFeedSummary,
  type FeedItem,
  type FeedModeId,
  type SummaryLoader,
} from "@/lib/changes/whats-new";
import { diffVersions, summarizeChange, type ChangeSummary } from "@/lib/diff";
import { plural } from "@/lib/files/format";
import { basketKind, itemsFor, reviewHunksOf } from "@/lib/review/file-items";
import { COMMON_MESSAGES } from "@/lib/messages/common";
import { useChanges } from "./use-change-tracker";

/**
 * One mode of the What's new panel: where the rows come from, how a row's summary is
 * computed, and what "mark as seen" means for it: "changes" (since viewed) and "uncommitted"
 * (git status, see components/git/uncommitted-source).
 */
export interface FeedSource {
  id: FeedModeId;
  /** mode name (shown when there is more than one) */
  label: string;
  /** newest first */
  items: FeedItem[];
  /** false while the list is still loading */
  ready: boolean;
  emptyText: string;
  /** lazily computed summaries (rows on screen); absent when `detail` gives them at once */
  loader?: SummaryLoader<ChangeSummary>;
  loadSummary?(item: FeedItem): Promise<ChangeSummary>;
  /** the row's summary, known without loading anything */
  detail?(item: FeedItem): SummaryDetail;
  /** a short tag before the name (e.g. the git status letter) */
  badge?(item: FeedItem): { text: string; title: string } | null;
  /** how a row opens (default: the panel's onOpen) */
  open?(path: string): void;
  /** a line under the list (e.g. the branch), or an error */
  note?: string | null;
  /** called when the mode is shown (refreshes a list that is not live) */
  onShow?(): void;
  /** per-row action; absent when the mode has none */
  markSeen?(paths: string[]): void;
  markAllSeen?(): void;
  /** puts the row's changes in the review basket (kinds it supports); absent when the mode has none */
  addToBasket?(item: FeedItem): void;
}

/** "Changed since you last looked": the files with a sidebar dot (the tracker comes from ChangesContext). */
export function useChangesSource(tree: TreeResponse | null): FeedSource | null {
  const tracker = useChanges();
  const [loader] = useState(() => createSummaryLoader<ChangeSummary>());
  const seen = tracker?.seen;
  const changed = tracker?.changed;
  const items = useMemo(
    () => (tree && changed && seen ? changedItems(tree.files, changed, seen) : []),
    [tree, changed, seen],
  );
  const latest = useRef(tracker);
  useEffect(() => {
    latest.current = tracker;
  });

  const loadSummary = useCallback(async (item: FeedItem): Promise<ChangeSummary> => {
    const t = latest.current;
    if (!t) throw new Error("changes: not ready"); // not cached: retried
    const base = t.seen.get(item.path);
    if (!base) return { type: "new" }; // never viewed: nothing to compare with
    const markdown = isMarkdownText(item.kind);
    const textKind = isTracked(item.kind);
    const tooLarge = textKind && item.size > trackedMax(item.kind);
    return loadFeedSummary({
      textKind,
      tooLarge,
      baseText: async () => (await t.getSnapshot(item.path, { throwOnError: true }))?.text ?? null,
      currentText: async () => {
        try {
          return await api.trackedText(item.path, item.kind);
        } catch (e) {
          // Network or server failure: rejected, so not cached and tried again later.
          if (!(e instanceof ApiError) || e.status === HTTP.NO_RESPONSE || e.status >= HTTP.SERVER_ERROR) throw e;
          return null; // gone meanwhile, unreadable: the summary works from the size
        }
      },
      summarize: (baseText, currentText) => {
        const { lineDiff, markdownDiff } =
          baseText !== null && currentText !== null
            ? diffVersions(baseText, currentText, markdown, { timeoutMs: FEED_DIFF_TIMEOUT_MS })
            : { lineDiff: null, markdownDiff: null };
        return summarizeChange({
          markdown,
          textKind,
          baseText,
          currentText,
          lineDiff,
          markdownDiff,
          sizeDelta: base ? item.size - base.size : 0,
          tooLarge,
          lineMarks: hasLineMarks(item.kind),
        });
      },
    });
  }, []);

  const markSeen = useCallback((paths: string[]) => {
    const t = latest.current;
    if (!t) return;
    // The records replaced: one per file actually marked (paths seen meanwhile are skipped).
    const prev = t.markSeen(paths);
    if (!prev.length) return;
    toast(prev.length === 1 ? "Marked as seen" : `Marked ${prev.length.toLocaleString()} files as seen`, {
      description: prev.length === 1 ? prev[0].path : undefined,
      action: { label: COMMON_MESSAGES.undo, onClick: () => latest.current?.restoreSeen(prev) },
    });
  }, []);
  const markAllSeen = useCallback(() => markSeen(items.map((i) => i.path)), [markSeen, items]);

  // The review basket: the row's changes as the banner would show them (the full diff budget).
  const basket = useBasket();
  const basketRef = useRef(basket);
  useEffect(() => {
    basketRef.current = basket;
  });
  const hasBasket = Boolean(basket);
  const addToBasket = useCallback(async (item: FeedItem) => {
    const t = latest.current;
    if (!t || !basketRef.current || !basketKind(item.kind)) return;
    try {
      const [snap, cur] = await Promise.all([t.getSnapshot(item.path), api.trackedText(item.path, item.kind)]);
      if (snap?.text == null) {
        toast("No earlier copy saved to compare", { description: item.path });
        return;
      }
      const d = diffVersions(snap.text, cur, isMarkdownText(item.kind));
      const hunks = reviewHunksOf(item.kind, d);
      const ext = item.name.includes(".") ? item.name.slice(item.name.lastIndexOf(".") + 1) : "";
      const symbols = item.kind === "code" && hunks.length ? await symbolsOf({ ...item, ext }, cur) : null;
      const b = basketRef.current;
      if (!b) return;
      addWithToast(b, itemsFor(item, hunks, d.markdownDiff, symbols, cur), `${plural(hunks.length, "change")} in ${item.name}`);
    } catch {
      toast.error("Could not read the changes", { description: item.path });
    }
  }, []);

  return useMemo<FeedSource | null>(
    () =>
      tracker
        ? {
            id: "changes",
            label: "Changed since viewed",
            items,
            ready: tracker.ready && tree !== null,
            emptyText: "Nothing new since you last looked",
            loader,
            loadSummary,
            markSeen,
            markAllSeen,
            addToBasket: hasBasket ? (i: FeedItem) => void addToBasket(i) : undefined,
          }
        : null,
    [tracker, tree, items, loader, loadSummary, markSeen, markAllSeen, hasBasket, addToBasket],
  );
}
