"use client";

// The Hidden files dialog's content, mounted while it is open: the notices, the groups and the
// pattern form. Data, changes, expansion and counts live in hooks/hiding; the tree and the
// sections are built by lib/hiding/hidden-{tree,sections}.ts.

import { useCallback, useEffect, useMemo, useState } from "react";
import { InlineError } from "@/components/common/inline-error";
import { AddPatternForm } from "@/components/hiding/add-pattern-form";
import { GroupSection } from "@/components/hiding/group-section";
import { useHiddenChildren } from "@/hooks/hiding/use-hidden-children";
import { useHiddenCounts } from "@/hooks/hiding/use-hidden-counts";
import { useHidingChanges } from "@/hooks/hiding/use-hiding-changes";
import { useDebouncedReload, useHidingItems } from "@/hooks/hiding/use-hiding-items";
import { hidingClientId, ownUpdateRecent } from "@/lib/hiding/api";
import { HIDDEN_PAGE } from "@/lib/hiding/constants";
import { onHiddenChanged } from "@/lib/hiding/events";
import { mergeSticky } from "@/lib/hiding/hidden-items";
import { buildSections, countPaths, groupRows, listPatterns, type GroupLimits } from "@/lib/hiding/hidden-sections";
import { groupKey, type NodeCtx } from "@/lib/hiding/hidden-tree";
import { COMMON_MESSAGES } from "@/lib/messages/common";
import { HIDING_MESSAGES } from "@/lib/messages/hiding";

const FIRST_PAGE: GroupLimits = { builtin: HIDDEN_PAGE, dot: HIDDEN_PAGE, git: HIDDEN_PAGE, user: HIDDEN_PAGE, deny: HIDDEN_PAGE };

export function HiddenFilesBody({ root, onOpen }: { root: string; onOpen: (path: string, isDir: boolean) => void }) {
  const { reload, schedule, now: reloadNow } = useDebouncedReload();
  const { state, stateError, retryState, items, loadError, clearLoadError } = useHidingItems(root, reload);
  const { expanded, children, setOpen, stale } = useHiddenChildren();
  const afterChange = useCallback(() => {
    stale();
    schedule();
  }, [stale, schedule]);
  const rules = state?.rules ?? [];
  const changes = useHidingChanges(root, items, rules, afterChange);
  const [limit, setLimit] = useState<GroupLimits>(FIRST_PAGE);

  const rows = useMemo(() => (items ? mergeSticky(changes.sticky, items.rows) : []), [items, changes.sticky]);
  const byPath = useMemo(() => new Map(rows.map((r) => [r.path, r])), [rows]);
  const g = useMemo(() => groupRows(rows), [rows]);
  const { counts, reset: resetCounts } = useHiddenCounts(
    root,
    useMemo(() => countPaths(g, limit, (key) => expanded.has(key)), [g, limit, expanded]),
  );

  // Other tabs (a "hiding" event; our own echo is skipped) and the watcher (hidden_changed).
  useEffect(
    () =>
      onHiddenChanged((client) => {
        if (client !== hidingClientId) schedule();
        if (client === hidingClientId || (client === null && ownUpdateRecent())) return;
        resetCounts();
        stale();
      }),
    [schedule, resetCounts, stale],
  );

  const enabled = Boolean(state?.enabled);
  const ctx: NodeCtx = {
    enabled,
    visibleOf: changes.visibleOf,
    childVisible: (p) => changes.pend(p) ?? changes.sticky.get(p)?.visible ?? byPath.get(p)?.visible ?? false,
    busy: changes.isBusy,
    isOpen: (key) => expanded.has(key),
    setOpen,
    count: (p) => counts.get(p),
    children: (folder) => children.get(folder),
    onOpen,
    patternVisible: changes.patternVisible,
    setRows: changes.setRows,
    setPatterns: changes.setPatterns,
  };
  // the shared store is version-ordered and updated by every change; items may lag a refetch
  const hideGit = state?.hide_git ?? items?.hide_git ?? false;
  const hideDot = state?.hide_dot ?? items?.hide_dot ?? true;
  const patterns = listPatterns(rules, changes.stickyPatterns, g.user);
  const sections = buildSections(ctx, {
    g,
    patterns,
    limit,
    hideDot,
    hideGit,
    gitAvailable: items?.git_available ?? state?.git_available ?? false,
    onDotHeader: changes.toggleHeader("dot", g.dot, hideDot),
    onGitHeader: changes.toggleHeader("git", g.git, hideGit),
  });

  const nothing = items && !rows.length && !patterns.length;
  const retryLoad = () => {
    clearLoadError();
    reloadNow();
  };

  return (
    <>
      {!state && stateError ? <InlineError onRetry={retryState}>Could not load the hiding settings: {stateError}</InlineError> : null}
      {items && loadError ? <InlineError onRetry={retryLoad}>Could not refresh the list: {loadError}</InlineError> : null}
      {state && !state.enabled ? (
        <p className="rounded-md border border-amber-500/40 bg-amber-500/5 p-2 text-xs">
          Hiding settings are off for this folder{state.disabled_reason ? `: ${state.disabled_reason}` : "."}
        </p>
      ) : null}
      <div className="-mx-1 min-h-0 flex-1 space-y-4 overflow-y-auto px-1">
        {!items ? (
          loadError ? (
            <InlineError size="sm" onRetry={retryLoad}>
              {loadError}
            </InlineError>
          ) : (
            <p className="text-sm text-muted-foreground">{COMMON_MESSAGES.loading}</p>
          )
        ) : (
          <>
            {nothing ? <p className="text-sm text-muted-foreground">{HIDING_MESSAGES.nothingHidden}</p> : null}
            {sections.map((s) => (
              <GroupSection
                key={s.id}
                section={s}
                enabled={enabled}
                busy={changes.isBusy(groupKey(s.id))}
                shown={limit[s.id]}
                onMore={() => setLimit((l) => ({ ...l, [s.id]: l[s.id] + HIDDEN_PAGE }))}
              />
            ))}
            {items.truncated ? <p className="text-xs text-muted-foreground">{HIDING_MESSAGES.listTruncated}</p> : null}
          </>
        )}
      </div>
      <AddPatternForm root={root} enabled={enabled} maxLength={state?.limits.max_rule_len} onAdded={schedule} />
    </>
  );
}
