"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronRightIcon, ListIcon } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { ResizeHandle, useTocWidth } from "@/components/resize-handle";
import { useActiveHeading } from "@/hooks/use-active-heading";
import { TOC_SPEC } from "@/lib/layout/panel-size";
import { plural } from "@/lib/files/format";
import type { TocHeading } from "@/lib/outline/toc";
import { cn } from "@/lib/utils";
import { FilterBox } from "./filter-box";
import { TocList, type ListOptions } from "./toc-list";

// The table of contents of a document or the outline of a code file: a panel docked on wide screens,
// a collapsible block above the content on narrow ones.
export type { TocHeading };

export interface TocProps extends ListOptions {
  headings: TocHeading[];
  /** word count of the document, shown next to the title */
  words?: number;
  onSelect: (id: string) => void;
  /** heading of the panel (default "On this page") / the inline block (default "Contents") */
  title?: string;
  /** accessible name of the nav (default "Table of contents") */
  label?: string;
  /** the active row, when the caller tracks it (otherwise headings in view, by id) */
  active?: string | null;
  /** fewest rows for the panel to show (default 2) */
  minItems?: number;
  /** show a filter box above the list from this many rows on (default: never) */
  filterFrom?: number;
  className?: string;
}

/** Fewest rows for a table of contents to show at all. */
export const TOC_MIN_ITEMS = 2;
/** Classes of the panel docked to the right edge of the viewer (code outline, document contents). */
export const TOC_DOCKED_CLASS = "top-16 max-h-[calc(100svh-4.5rem)] border-l pt-3 pr-2 pl-1";

const NO_HEADINGS: TocHeading[] = [];
/** The active row is kept this far (px) below the panel's top edge and above its bottom edge. */
const KEEP_TOP_PX = 32;
const KEEP_BOTTOM_PX = 8;

/** Sticky side panel on wide screens. */
export function TocPanel({
  headings,
  words,
  onSelect,
  title = "On this page",
  label = "Table of contents",
  active: activeProp,
  minItems = TOC_MIN_ITEMS,
  filterFrom,
  collapsible,
  changed,
  className,
}: TocProps) {
  const observed = useActiveHeading(activeProp === undefined ? headings : NO_HEADINGS);
  const active = activeProp === undefined ? observed : activeProp;
  const { width: tocWidth, reserved: tocReserved } = useTocWidth();
  const [query, setQuery] = useState("");
  const navRef = useRef<HTMLElement>(null);

  // Keep the active row in view inside the panel (never scrolls the page).
  useEffect(() => {
    const nav = navRef.current;
    if (!nav || !active || activeProp === undefined) return;
    const row = nav.querySelector<HTMLElement>(`[data-toc-id="${CSS.escape(active)}"]`);
    if (!row) return;
    const r = row.getBoundingClientRect();
    const n = nav.getBoundingClientRect();
    if (r.top < n.top + KEEP_TOP_PX) nav.scrollTop -= n.top + KEEP_TOP_PX - r.top;
    else if (r.bottom > n.bottom - KEEP_BOTTOM_PX) nav.scrollTop += r.bottom - n.bottom + KEEP_BOTTOM_PX;
  }, [active, activeProp]);

  if (headings.length < minItems) return null;
  const filter = filterFrom !== undefined && headings.length >= filterFrom;
  return (
    // The width comes from --toc-width (set here, changed with the handle on the left edge).
    <div
      style={{ ["--toc-width" as string]: `${tocWidth}px` }}
      className={cn(
        "no-print sticky top-20 hidden max-h-[calc(100svh-6rem)] w-[var(--toc-width,15rem)] shrink-0 flex-col xl:flex",
        className,
      )}
    >
      <ResizeHandle
        spec={TOC_SPEC}
        cssVar="--toc-width"
        dir={-1}
        label={`Resize ${title.toLowerCase()}`}
        className="-left-1"
        scope="parent"
        reserved={tocReserved}
      />
      <nav ref={navRef} aria-label={label} className="no-scrollbar min-h-0 flex-1 overflow-y-auto pb-6">
        <div className="mb-2 flex items-center gap-1.5 px-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          <ListIcon className="size-3.5" /> {title}
          {words ? (
            <span className="ml-auto font-normal tracking-normal normal-case">{plural(words, "word")}</span>
          ) : null}
        </div>
        {filter ? <FilterBox value={query} onChange={setQuery} label={`Filter ${title.toLowerCase()}`} /> : null}
        <TocList
          headings={headings}
          active={active}
          onSelect={onSelect}
          collapsible={collapsible}
          query={filter ? query : ""}
          changed={changed}
        />
      </nav>
    </div>
  );
}

/** Collapsible block shown above the article on narrower screens. */
export function TocInline({
  headings,
  words,
  onSelect,
  title = "Contents",
  minItems = TOC_MIN_ITEMS,
  filterFrom,
  collapsible,
  changed,
  className,
}: TocProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  if (headings.length < minItems) return null;
  const filter = filterFrom !== undefined && headings.length >= filterFrom;
  return (
    <Collapsible open={open} onOpenChange={setOpen} className={cn("no-print mb-4 rounded-lg border xl:hidden", className)}>
      <CollapsibleTrigger className="flex w-full items-center gap-1.5 px-3 py-2 text-sm font-medium">
        <ChevronRightIcon className={cn("size-4 transition-transform", open && "rotate-90")} />
        {title}
        <span className="text-muted-foreground">({headings.length})</span>
        {words ? <span className="ml-auto text-xs font-normal text-muted-foreground">{plural(words, "word")}</span> : null}
      </CollapsibleTrigger>
      <CollapsibleContent className="no-scrollbar max-h-80 overflow-y-auto border-t px-1 py-2">
        {filter ? (
          <div className="px-1">
            <FilterBox value={query} onChange={setQuery} label={`Filter ${title.toLowerCase()}`} />
          </div>
        ) : null}
        <TocList
          headings={headings}
          active={null}
          onSelect={onSelect}
          collapsible={collapsible}
          query={filter ? query : ""}
          changed={changed}
        />
      </CollapsibleContent>
    </Collapsible>
  );
}
