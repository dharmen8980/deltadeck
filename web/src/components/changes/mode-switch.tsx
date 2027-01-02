"use client";

import { cn } from "@/lib/utils";

/** Which comparison the banner shows: since the last visit, or since the last commit. */
export type BannerMode = "seen" | "git";

/** The banner's switch between the two comparisons. */
export function ModeSwitch({ mode, onMode }: { mode: BannerMode; onMode: (m: BannerMode) => void }) {
  return (
    <span role="tablist" aria-label="Compare with" className="inline-flex rounded-md border border-sky-500/30 p-px">
      {(
        [
          ["seen", "Since last viewed"],
          ["git", "Since last commit"],
        ] as const
      ).map(([m, label]) => (
        <button
          key={m}
          type="button"
          role="tab"
          aria-selected={mode === m}
          className={cn(
            "cursor-pointer rounded-[5px] px-1.5 py-px",
            mode === m ? "bg-sky-500/15 font-medium" : "text-sky-800/70 hover:text-sky-900 dark:text-sky-300/70 dark:hover:text-sky-100",
          )}
          onClick={() => onMode(m)}
        >
          {label}
        </button>
      ))}
    </span>
  );
}
