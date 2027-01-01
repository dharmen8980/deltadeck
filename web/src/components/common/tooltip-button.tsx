"use client";

import type { ComponentType, ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { WithTooltip } from "@/components/common/with-tooltip";

/** A menu or dialog trigger (DropdownMenuTrigger, DialogTrigger) that the button opens. */
type Trigger = ComponentType<{ asChild?: boolean; children?: ReactNode }>;

/** A ghost icon button whose label is its accessible name and its tooltip (with `keys`, the
 * shortcut, after it). `tip` replaces the tooltip text where it says more than the name; with
 * `trigger` the button opens that menu or dialog. */
export function TooltipButton({
  label,
  keys,
  tip,
  trigger: Trigger,
  size = "icon-sm",
  children,
  ...props
}: React.ComponentProps<typeof Button> & { label: string; keys?: string; tip?: ReactNode; trigger?: Trigger }) {
  const button = (
    <Button variant="ghost" size={size} aria-label={label} {...props}>
      {children}
    </Button>
  );
  return (
    <WithTooltip
      tip={
        <>
          {tip ?? label}
          {keys ? <span className="opacity-60">{keys}</span> : null}
        </>
      }
    >
      {Trigger ? <Trigger asChild>{button}</Trigger> : button}
    </WithTooltip>
  );
}
