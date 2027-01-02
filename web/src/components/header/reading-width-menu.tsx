"use client";

import { MoveHorizontalIcon } from "lucide-react";
import { TooltipButton } from "@/components/common/tooltip-button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { READING_LABELS, READING_WIDTHS, parseReadingWidth } from "@/lib/layout/panel-size";
import { setReadingWidth, useReadingWidth } from "@/lib/prefs/layout-prefs";

/** Max width of the markdown / Word document column (saved, shared by all documents). */
export function ReadingWidthMenu() {
  const width = useReadingWidth();
  return (
    <DropdownMenu>
      <TooltipButton label="Reading width" trigger={DropdownMenuTrigger}>
        <MoveHorizontalIcon />
      </TooltipButton>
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
