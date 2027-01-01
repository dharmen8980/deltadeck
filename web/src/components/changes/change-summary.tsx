import type { SummaryDetail } from "@/lib/changes/summary-detail";
import { cn } from "@/lib/utils";

/** The detail as shown: coloured dots per block kind, or the plain text. */
export function SummaryText({ detail, className }: { detail: SummaryDetail; className?: string }) {
  if (!detail.parts) return <span className={className}>{detail.text}</span>;
  return (
    <span className={cn("inline-flex flex-wrap items-center gap-x-2", className)}>
      {detail.lead ? <span aria-hidden>{detail.lead}</span> : null}
      {detail.parts.map((p) => (
        <span key={p.label} className="inline-flex items-center gap-1">
          <span className={cn("size-1.5 rounded-full", p.dot)} aria-hidden />
          {p.n.toLocaleString()} {p.label}
        </span>
      ))}
      <span className="sr-only">({detail.text})</span>
    </span>
  );
}
