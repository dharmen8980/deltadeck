"use client";

import { memo, useMemo, useState } from "react";
import { ChevronRightIcon } from "lucide-react";
import {
  activeShownId,
  hasChildren,
  minLevelOf,
  parentsOf,
  shownRows,
  TOC_MORE_STEPS,
  TOC_ROWS_STEP,
  type TocHeading,
} from "@/lib/outline/toc";
import { cn } from "@/lib/utils";

const NO_IDS: ReadonlySet<string> = new Set();
/** Indentation per level below the outermost, in rem. */
const INDENT_REM = 0.75;
/** Left padding of an outermost row without a fold chevron, in rem. */
const ROW_PAD_REM = 0.5;

export interface ListOptions {
  /** children can be folded under their parent */
  collapsible?: boolean;
  /** case-insensitive filter; matches are shown with their parents */
  query?: string;
  /** ids of entries holding a change since the last view (code outline): a dot after them */
  changed?: ReadonlySet<string>;
}

/** Arrow keys on a row: Up/Down move between rows, Right/Left unfold/fold (tree-like). */
function onRowKey(e: React.KeyboardEvent<HTMLAnchorElement>, toggle: ((open: boolean) => void) | null) {
  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    const list = e.currentTarget.closest("ul");
    if (!list) return;
    const links = [...list.querySelectorAll<HTMLAnchorElement>("a[data-toc-link]")];
    const next = links[links.indexOf(e.currentTarget) + (e.key === "ArrowDown" ? 1 : -1)];
    if (next) {
      e.preventDefault();
      next.focus();
    }
  } else if (toggle && (e.key === "ArrowRight" || e.key === "ArrowLeft")) {
    e.preventDefault();
    toggle(e.key === "ArrowRight");
  }
}

/** The rows of a table of contents: indented by level, foldable and filterable, rendered in steps. */
export const TocList = memo(function TocList({
  headings,
  active,
  onSelect,
  collapsible = false,
  query = "",
  changed,
}: {
  headings: TocHeading[];
  active: string | null;
  onSelect: (id: string) => void;
} & ListOptions) {
  const minLevel = useMemo(() => minLevelOf(headings), [headings]);
  // Folds belong to one list of headings: new headings (the file changed) start unfolded.
  const [fold, setFold] = useState<{ of: TocHeading[]; ids: ReadonlySet<string> }>({ of: headings, ids: NO_IDS });
  const collapsed = fold.of === headings ? fold.ids : NO_IDS;
  const setCollapsed = (id: string, open: boolean) =>
    setFold((prev) => {
      const ids = new Set(prev.of === headings ? prev.ids : NO_IDS);
      if (open) ids.delete(id);
      else ids.add(id);
      return { of: headings, ids };
    });
  const parents = useMemo(() => (collapsible || query ? parentsOf(headings) : null), [headings, collapsible, query]);
  const [more, setMore] = useState<{ of: TocHeading[]; limit: number }>({ of: headings, limit: TOC_ROWS_STEP });
  const limit = more.of === headings ? more.limit : TOC_ROWS_STEP;

  const shown = useMemo(
    () => (parents ? shownRows(headings, parents, query, collapsed) : null),
    [headings, parents, query, collapsed],
  );
  const activeShown = active && shown && parents ? activeShownId(headings, parents, shown, active) : active;

  const total = shown ? shown.reduce((n, v) => (v ? n + 1 : n), 0) : headings.length;
  if (total === 0) return <p className="px-2 py-1 text-xs text-muted-foreground">No matches</p>;

  const indent = (h: TocHeading) => (h.level - minLevel) * INDENT_REM;
  const rows: React.ReactNode[] = [];
  for (let i = 0; i < headings.length && rows.length < limit; i++) {
    if (shown && !shown[i]) continue;
    const h = headings[i];
    const foldable = collapsible && hasChildren(headings, i) && !query;
    const isOpen = !collapsed.has(h.id);
    rows.push(
      <li key={h.id} className={collapsible ? "flex items-center" : undefined} data-toc-id={h.id}>
        {collapsible ? (
          foldable ? (
            <button
              type="button"
              tabIndex={-1}
              aria-label={isOpen ? `Collapse ${h.text}` : `Expand ${h.text}`}
              aria-expanded={isOpen}
              className="flex size-4 shrink-0 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"
              style={{ marginLeft: `${indent(h)}rem` }}
              onClick={() => setCollapsed(h.id, !isOpen)}
            >
              <ChevronRightIcon className={cn("size-3 transition-transform", isOpen && "rotate-90")} />
            </button>
          ) : (
            <span className="size-4 shrink-0" style={{ marginLeft: `${indent(h)}rem` }} />
          )
        ) : null}
        <a
          href={`#${encodeURIComponent(h.id)}`}
          data-toc-link=""
          onClick={(e) => {
            e.preventDefault();
            onSelect(h.id);
          }}
          onKeyDown={collapsible ? (e) => onRowKey(e, foldable ? (open) => setCollapsed(h.id, open) : null) : undefined}
          className={cn(
            "block truncate rounded px-2 py-0.5 text-muted-foreground hover:bg-muted hover:text-foreground",
            collapsible && "min-w-0 flex-1 pl-1",
            activeShown === h.id && "bg-muted font-medium text-foreground",
          )}
          style={collapsible ? undefined : { paddingLeft: `${ROW_PAD_REM + indent(h)}rem` }}
          title={h.title ?? h.text}
          aria-current={activeShown === h.id ? "location" : undefined}
          aria-expanded={foldable ? isOpen : undefined}
        >
          {h.badge ? (
            <span
              className="mr-1.5 inline-block w-6 font-mono text-[10px] font-normal text-muted-foreground/70"
              title={h.badgeTitle}
            >
              {h.badge}
            </span>
          ) : null}
          {h.text}
          {changed?.has(h.id) ? <span className="sr-only"> (changed since you last viewed it)</span> : null}
        </a>
        {changed?.has(h.id) ? (
          <span
            className="mr-1 size-1.5 shrink-0 rounded-full bg-amber-500"
            data-toc-changed=""
            title="Changed since you last viewed it"
            aria-hidden
          />
        ) : null}
      </li>,
    );
  }

  return (
    <>
      <ul className="space-y-0.5 text-sm">{rows}</ul>
      {total > rows.length ? (
        <p className="px-2 pt-1 text-xs text-muted-foreground">
          First {rows.length.toLocaleString()} of {total.toLocaleString()}.{" "}
          <button
            type="button"
            className="underline underline-offset-2 hover:text-foreground"
            onClick={() => setMore({ of: headings, limit: limit + TOC_MORE_STEPS * TOC_ROWS_STEP })}
          >
            Show more
          </button>
        </p>
      ) : null}
    </>
  );
});
