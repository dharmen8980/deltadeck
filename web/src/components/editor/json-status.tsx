"use client";

import { AlertTriangleIcon, CheckIcon } from "lucide-react";
import type { JsonProblem } from "@/lib/edit/json-problem";

/** The toolbar's live JSON check: the first error (click to go there) or "valid JSON". */
export function JsonStatus({ problem, onGoto }: { problem: JsonProblem | null; onGoto: (p: JsonProblem) => void }) {
  if (problem)
    return (
      <button
        type="button"
        className="ml-1 inline-flex max-w-[40ch] items-center gap-1 truncate rounded px-1.5 py-0.5 text-xs text-destructive hover:bg-destructive/10"
        onClick={() => onGoto(problem)}
        title={problem.message}
      >
        <AlertTriangleIcon className="size-3.5 shrink-0" /> JSON error at {problem.line}:{problem.col}
      </button>
    );
  return (
    <span className="ml-1 inline-flex items-center gap-1 text-xs text-muted-foreground">
      <CheckIcon className="size-3.5 text-emerald-600" /> valid JSON
    </span>
  );
}
