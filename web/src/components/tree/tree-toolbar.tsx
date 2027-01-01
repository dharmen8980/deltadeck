"use client";

import type { ReactNode } from "react";
import { ArrowDownAZIcon, ArrowUpDownIcon, CalendarClockIcon, XIcon } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SidebarHeader, SidebarInput } from "@/components/ui/sidebar";
import { TooltipButton } from "@/components/common/tooltip-button";
import { FilterMenu, type FilterMenuProps } from "@/components/tree/filter-menu";
import { viewerHref } from "@/lib/files/paths";
import type { SortMode } from "@/lib/files/tree";
import { TREE_MESSAGES } from "@/lib/messages/tree";

function SortMenu({ sort, onSortChange }: { sort: SortMode; onSortChange: (s: SortMode) => void }) {
  return (
    <DropdownMenu>
      <TooltipButton label="Sort" tip={<>Sort: {sort === "mtime" ? "modified time" : "name"}</>} trigger={DropdownMenuTrigger}>
        {sort === "mtime" ? <CalendarClockIcon /> : <ArrowDownAZIcon />}
      </TooltipButton>
      <DropdownMenuContent align="end" className="min-w-44">
        <DropdownMenuLabel className="flex items-center gap-1.5">
          <ArrowUpDownIcon className="size-3.5" /> Sort by
        </DropdownMenuLabel>
        <DropdownMenuRadioGroup value={sort} onValueChange={(v) => onSortChange(v as SortMode)}>
          <DropdownMenuRadioItem value="name">
            <ArrowDownAZIcon /> Name
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="mtime">
            <CalendarClockIcon /> Modified time
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export interface TreeToolbarProps extends FilterMenuProps {
  rootName: string;
  /** full root path, shown as the name's tooltip */
  rootPath?: string | null;
  /** folder switcher rendered next to the root name */
  rootSwitcher?: ReactNode;
  onOpen: (path: string) => void;
  sort: SortMode;
  onSortChange: (s: SortMode) => void;
  filter: string;
  onFilterChange: (s: string) => void;
  /** What's new shows in place of the tree (the name filter hides) */
  filterHidden: boolean;
}

/** The sidebar header: the root folder's name (opens its folder view), the folder switcher, sort and
 * filter menus, and the name filter. */
export function TreeToolbar({ rootName, rootPath, rootSwitcher, onOpen, sort, onSortChange, filter, onFilterChange, filterHidden, ...filterMenu }: TreeToolbarProps) {
  return (
    <SidebarHeader className="gap-2 border-b">
      <div className="flex items-center gap-2 px-1">
        <a
          href={viewerHref("")}
          onClick={(e) => {
            e.preventDefault();
            onOpen("");
          }}
          className="min-w-0 flex-1 truncate font-semibold"
          title={rootPath || rootName}
        >
          {rootName || "viewer"}
        </a>
        {rootSwitcher}
        <SortMenu sort={sort} onSortChange={onSortChange} />
        <FilterMenu {...filterMenu} />
      </div>
      <div className="relative" hidden={filterHidden}>
        <SidebarInput
          placeholder="Filter files..."
          value={filter}
          onChange={(e) => onFilterChange(e.target.value)}
          onKeyDown={(e) => e.key === "Escape" && onFilterChange("")}
          aria-label={TREE_MESSAGES.filterFiles}
        />
        {filter ? (
          <button
            type="button"
            className="absolute top-1/2 right-2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            onClick={() => onFilterChange("")}
            aria-label="Clear filter"
          >
            <XIcon className="size-3.5" />
          </button>
        ) : null}
      </div>
    </SidebarHeader>
  );
}
