"use client";

import { ArrowLeftIcon, ArrowRightIcon } from "lucide-react";
import { TooltipButton } from "@/components/common/tooltip-button";
import { goBack, goForward, useHistoryNav } from "@/hooks/use-route";
import { shortcutLabel } from "@/lib/keys/app-keys";

/** Back / Forward through the files and places visited in this tab, like a browser's. */
export function HistoryButtons({ mac, desktop }: { mac: boolean; desktop: boolean }) {
  const can = useHistoryNav();
  return (
    <div className="flex shrink-0 items-center">
      <TooltipButton label="Back" keys={shortcutLabel("back", mac, desktop)} disabled={!can.back} onClick={goBack}>
        <ArrowLeftIcon />
      </TooltipButton>
      <TooltipButton label="Forward" keys={shortcutLabel("forward", mac, desktop)} disabled={!can.forward} onClick={goForward}>
        <ArrowRightIcon />
      </TooltipButton>
    </div>
  );
}
