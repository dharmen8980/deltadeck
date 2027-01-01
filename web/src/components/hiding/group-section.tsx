"use client";

import { useId } from "react";
import { LockIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { HiddenCheck } from "@/components/hiding/hidden-check";
import { RowTree } from "@/components/hiding/row-tree";
import { HIDDEN_PAGE } from "@/lib/hiding/constants";
import type { Section } from "@/lib/hiding/hidden-sections";

/** One group of the Hidden files dialog: its header eye (a lock for Protected), help, rows and "Show N more". */
export function GroupSection({
  section: s,
  enabled,
  busy,
  shown,
  onMore,
}: {
  section: Section;
  enabled: boolean;
  busy: boolean;
  shown: number;
  onMore: () => void;
}) {
  const id = useId();
  const label = `${s.title} (${s.count.toLocaleString()})`;
  return (
    <section aria-labelledby={id} className="space-y-1">
      {s.header ? (
        <label className="flex items-center gap-2 text-sm font-medium" title={s.header.title}>
          <HiddenCheck
            tabIndex={0}
            spec={{
              checked: s.header.state === "checked",
              mixed: s.header.state === "mixed",
              disabled: !enabled || busy || Boolean(s.header.disabled),
              busy,
              label,
              onChange: s.header.onChange,
            }}
          />
          <span id={id}>{label}</span>
        </label>
      ) : (
        <h3 id={id} className="flex items-center gap-2 text-sm font-medium">
          <LockIcon className="size-4 text-muted-foreground" aria-hidden /> {label}
        </h3>
      )}
      {s.help ? <p className="pl-6 text-xs text-muted-foreground">{s.help}</p> : null}
      {s.nodes.length ? (
        <RowTree label={s.title} nodes={s.nodes} />
      ) : s.empty ? (
        <p className="pl-6 text-xs text-muted-foreground">{s.empty}</p>
      ) : null}
      {s.total > shown ? (
        <Button variant="ghost" size="xs" className="ml-6" onClick={onMore}>
          Show {Math.min(HIDDEN_PAGE, s.total - shown).toLocaleString()} more
        </Button>
      ) : null}
    </section>
  );
}
