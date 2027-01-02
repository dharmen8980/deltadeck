"use client";

import { EyeIcon, EyeOffIcon } from "lucide-react";
import { nextVisible, type CheckSpec } from "@/lib/hiding/hidden-tree";
import { cn } from "@/lib/utils";

/** An eye toggle: open = visible, crossed out = hidden, dashed = mixed (a group partly shown; a click shows all). */
export function HiddenCheck({
  spec,
  describedBy,
  tabIndex = -1,
}: {
  spec: CheckSpec;
  describedBy?: string;
  /** -1 in a row tree (the treeitem takes Space); 0 for a group header */
  tabIndex?: number;
}) {
  const on = spec.checked && !spec.mixed;
  const Icon = spec.checked || spec.mixed ? EyeIcon : EyeOffIcon;
  return (
    <button
      type="button"
      tabIndex={tabIndex}
      // the label stays "Show …" (pressed = shown); the title says what a click does
      aria-pressed={spec.mixed ? "mixed" : spec.checked}
      aria-label={`Show ${spec.label}`}
      aria-describedby={describedBy}
      aria-busy={spec.busy || undefined}
      title={`${on ? "Hide" : "Show"} ${spec.label}${spec.mixed ? " (some are hidden)" : ""}`}
      disabled={spec.disabled}
      className={cn(
        "flex size-4 shrink-0 items-center justify-center rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-40",
        on ? "text-foreground" : "text-muted-foreground",
        !spec.checked && !spec.mixed && "opacity-60",
        spec.busy && "animate-pulse",
      )}
      onClick={() => spec.onChange(nextVisible(spec))}
    >
      <Icon className="size-4" strokeDasharray={spec.mixed ? "3 2" : undefined} aria-hidden />
    </button>
  );
}
