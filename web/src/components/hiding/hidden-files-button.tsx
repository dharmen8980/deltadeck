"use client";

// The eye in the sidebar header (left of Folder settings): how many top-level items are hidden
// (/api/tree hidden_count) and the Hidden files dialog. Shown in every mode once a folder is open.

import { useState } from "react";
import { EyeIcon, EyeOffIcon } from "lucide-react";
import { HiddenFilesDialog } from "@/components/hiding/hidden-files-dialog";
import { DialogTrigger } from "@/components/ui/dialog";
import { TooltipButton } from "@/components/common/tooltip-button";

/** The badge shows counts up to this, then "99+". */
const BADGE_MAX = 99;

export function HiddenFilesButton({
  root,
  count,
  onOpen,
}: {
  root: string;
  count: number;
  onOpen: (path: string, isDir: boolean) => void;
}) {
  const [open, setOpen] = useState(false);
  const Icon = count ? EyeOffIcon : EyeIcon;
  return (
    // DialogTrigger: Radix returns focus to this button when the dialog closes.
    <HiddenFilesDialog root={root} open={open} onOpenChange={setOpen} onOpen={onOpen}>
      <TooltipButton
        label={count ? `Hidden files, ${count.toLocaleString()} hidden` : "Hidden files"}
        tip="Hidden files"
        trigger={DialogTrigger}
        className="relative"
      >
        <Icon />
        {count ? (
          <span
            className="absolute -top-0.5 -right-0.5 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-muted-foreground px-0.5 text-[9px] leading-none text-background"
            aria-hidden
          >
            {count > BADGE_MAX ? `${BADGE_MAX}+` : count}
          </span>
        ) : null}
      </TooltipButton>
    </HiddenFilesDialog>
  );
}
