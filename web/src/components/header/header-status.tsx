"use client";

import { LockIcon, PencilIcon } from "lucide-react";
import { WithTooltip } from "@/components/common/with-tooltip";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { EventsStatus } from "@/hooks/use-events";
import { shortcutLabel } from "@/lib/keys/app-keys";
import { cn } from "@/lib/utils";

/** "Read-only" badge; `readOnly` says why editing is off ("" = started with --read-only). */
export function ReadOnlyBadge({ readOnly }: { readOnly: string }) {
  return (
    <Badge
      variant="outline"
      className="mr-1 gap-1 text-muted-foreground"
      title={`Editing is off: ${readOnly || "this server was started with --read-only"}.`}
    >
      <LockIcon className="size-3" aria-hidden />
      <span className="sr-only lg:not-sr-only">Read-only</span>
    </Badge>
  );
}

/** Done while editing, else Edit when the open file can be edited (`onEdit` set), with their shortcuts. */
export function EditToggle({
  editing,
  onEdit,
  onDone,
  mac,
  desktop,
}: {
  editing: boolean;
  onEdit?: () => void;
  onDone?: () => void;
  mac: boolean;
  desktop: boolean;
}) {
  if (editing) {
    return (
      <WithTooltip
        tip={
          <>
            Done editing <span className="opacity-60">{shortcutLabel("done", mac, desktop)}</span>
          </>
        }
      >
        <Button size="sm" variant="outline" className="mr-1" onClick={onDone}>
          Done
        </Button>
      </WithTooltip>
    );
  }
  if (!onEdit) return null;
  return (
    <WithTooltip
      tip={
        <>
          Edit <span className="opacity-60">{shortcutLabel("edit", mac, desktop)}</span>
        </>
      }
    >
      <Button size="sm" variant="outline" className="mr-1" onClick={onEdit}>
        <PencilIcon /> Edit
      </Button>
    </WithTooltip>
  );
}

/** The live-updates dot: green connected, amber connecting, red retrying. */
export function LiveDot({ status }: { status: EventsStatus }) {
  return (
    <WithTooltip
      tip={status === "open" ? "Live updates connected" : status === "connecting" ? "Connecting..." : "Live updates disconnected, retrying"}
    >
      <span
        className={cn(
          "mx-1 inline-block size-2 rounded-full",
          status === "open" ? "bg-emerald-500" : status === "connecting" ? "bg-amber-400" : "bg-red-500",
        )}
        aria-label={`Live updates: ${status}`}
      />
    </WithTooltip>
  );
}
