"use client";

// The Hidden files dialog's changes: one place for the eyes in flight (pending), the keys being
// changed (busy) and the rows and patterns changed this session (sticky: listed until the dialog
// closes). Rows stay clickable while a change runs; lib/hiding/api.ts queues updates in order.

import { useState } from "react";
import { toast } from "sonner";
import { errorMessage, type HiddenItems, type HiddenRow, type HidingUpdateResult } from "@/lib/api";
import { appliedSummary, hidePaths, mergeApplied, setHideDot, setHideGit, showPaths, updateHiding } from "@/lib/hiding/api";
import { ADD_BATCH } from "@/lib/hiding/constants";
import { foldPath } from "@/lib/hiding/hidden-items";
import { groupKey, patternKey, type PatternItem } from "@/lib/hiding/hidden-tree";
import { HIDING_MESSAGES } from "@/lib/messages/hiding";

type Pending = Map<string, { v: boolean; done: boolean }>;

function combine(results: HidingUpdateResult[]): HidingUpdateResult | null {
  const last = results[results.length - 1];
  return last ? { ...last, applied: mergeApplied(results.map((r) => r.applied)) } : null;
}

const setPendingTo = (p: Pending, list: [string, boolean][], done: boolean | null): Pending => {
  const next = new Map(p);
  for (const [k, v] of list) {
    if (done === false) next.set(k, { v, done });
    else if (next.get(k)?.v === v) {
      if (done) next.set(k, { v, done });
      else next.delete(k);
    }
  }
  return next;
};

const bump = (b: Map<string, number>, key: string, by: 1 | -1) => {
  const next = new Map(b);
  const n = (next.get(key) ?? (by > 0 ? 0 : 1)) + by;
  if (n > 0) next.set(key, n);
  else next.delete(key);
  return next;
};

/** `items`: the listing (applied changes show in each new one); `rules`: the folder's patterns;
 * `afterChange`: runs when any change ends (refetch the listing). */
export function useHidingChanges(root: string, items: HiddenItems | null, rules: string[], afterChange: () => void) {
  /** rows the user changed this session, with `visible` as they set it: listed until close */
  const [sticky, setSticky] = useState<Map<string, HiddenRow>>(() => new Map());
  /** patterns the user removed (or re-added) this session, with the rows they matched */
  const [stickyPatterns, setStickyPatterns] = useState<Map<string, HiddenRow[]>>(() => new Map());
  /** toggle values of changes in flight (`done`: applied, until the rows are refetched); dropped on error */
  const [pending, setPending] = useState<Pending>(() => new Map());
  /** changes in flight per key (a row's path, "group:git"...) */
  const [busy, setBusy] = useState<Map<string, number>>(() => new Map());

  const pend = (key: string) => pending.get(key)?.v;
  const visibleOf = (r: HiddenRow) => pend(r.path) ?? r.visible;
  const inRules = new Set(rules.map(foldPath));
  const patternVisible = (rule: string) => pend(patternKey(rule)) ?? !inRules.has(foldPath(rule));

  // A new listing shows the applied changes: their pending values go (in the same render as it).
  const [listed, setListed] = useState(items);
  if (listed !== items) {
    setListed(items);
    setPending((p) => new Map([...p].filter(([, x]) => !x.done)));
  }

  const run = async (busyKey: string, optimistic: [string, boolean][], fn: () => Promise<HidingUpdateResult | null>, after?: () => void) => {
    setBusy((b) => bump(b, busyKey, 1));
    setPending((p) => setPendingTo(p, optimistic, false));
    try {
      const res = await fn();
      after?.();
      setPending((p) => setPendingTo(p, optimistic, true));
      const summary = res ? appliedSummary(res.applied) : null;
      if (summary) toast(summary);
    } catch (e) {
      setPending((p) => setPendingTo(p, optimistic, null));
      toast.error(HIDING_MESSAGES.changeFailed, { description: errorMessage(e) });
    } finally {
      setBusy((b) => bump(b, busyKey, -1));
      afterChange();
    }
  };

  const stick = (list: HiddenRow[], unstick: string[] = []) =>
    setSticky((prev) => {
      const next = new Map(prev);
      for (const r of list) next.set(r.path, r);
      for (const p of unstick) next.delete(p);
      return next;
    });

  /** Shows or hides these rows (each exact path). */
  const setRows = (busyKey: string, list: HiddenRow[], visible: boolean, extraSticky: HiddenRow[] = [], unstick: string[] = []) => {
    const change = list.filter((r) => visibleOf(r) !== visible);
    if (!change.length) return;
    const paths = change.map((r) => r.path);
    void run(
      busyKey,
      paths.map((p) => [p, visible]),
      () => (visible ? showPaths(root, paths) : hidePaths(root, paths)),
      () => stick([...extraSticky, ...change.map((r) => ({ ...r, visible }))], unstick),
    );
  };

  /** Removes (shows) or adds (hides) these patterns, and shows or hides `alsoRows` with them. */
  const setPatterns = (busyKey: string, list: PatternItem[], visible: boolean, alsoRows: HiddenRow[] = []) => {
    const change = list.filter((p) => patternVisible(p.rule) !== visible);
    const rowChange = alsoRows.filter((r) => visibleOf(r) !== visible);
    if (!change.length && !rowChange.length) return;
    const pats = change.map((p) => p.rule);
    const paths = rowChange.map((r) => r.path);
    void run(
      busyKey,
      [...pats.map((p): [string, boolean] => [patternKey(p), visible]), ...paths.map((p): [string, boolean] => [p, visible])],
      async () => {
        const results: HidingUpdateResult[] = [];
        if (visible) {
          if (pats.length) results.push(await updateHiding(root, { remove_rules: pats }));
          if (paths.length) results.push(await showPaths(root, paths));
        } else {
          for (let i = 0; i < pats.length; i += ADD_BATCH) results.push(await updateHiding(root, { add_rules: pats.slice(i, i + ADD_BATCH) }));
          if (paths.length) results.push(await hidePaths(root, paths));
        }
        return combine(results);
      },
      () => {
        setStickyPatterns((prev) => {
          const next = new Map(prev);
          for (const p of change) next.set(p.rule, p.rows);
          return next;
        });
        stick(rowChange.map((r) => ({ ...r, visible })));
      },
    );
  };

  /** The Dotfiles or Git-ignored header eye. Hiding hides all of them and future ones (per-path
   * choices on them are cleared; shown ones leave the sidebar at once, ones the user showed may keep
   * their choice); showing turns the flag off, or, with it off already, shows the hidden rows. */
  const toggleHeader = (group: "dot" | "git", rows: HiddenRow[], hideNew: boolean) => (visible: boolean) => {
    const key = groupKey(group);
    if (visible && !hideNew) return setRows(key, rows, true);
    const setFlag = group === "git" ? setHideGit : setHideDot;
    const paths = visible ? rows.map((r) => r.path) : rows.filter((r) => visibleOf(r) && r.choice !== "show").map((r) => r.path);
    void run(
      key,
      rows.map((r) => [r.path, visible]),
      () => setFlag(root, !visible, paths),
      () => stick(rows.map((r) => ({ ...r, visible, choice: undefined }))),
    );
  };

  return { sticky, stickyPatterns, pend, visibleOf, patternVisible, isBusy: (key: string) => busy.has(key), setRows, setPatterns, toggleHeader };
}
