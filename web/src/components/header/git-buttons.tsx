"use client";

import { GitCommitHorizontalIcon, GitCompareArrowsIcon } from "lucide-react";
import { TooltipButton } from "@/components/common/tooltip-button";
import { GIT_STATUS_WORDS } from "@/lib/git/git";
import type { GitHeaderState } from "@/lib/shell/git-header";
import { cn } from "@/lib/utils";

/** Toggles of the git views: changes since the last commit, and blame. */
export function GitButtons({ git }: { git: GitHeaderState }) {
  const compare = git.mode === "compare";
  const blame = git.mode === "blame";
  const word = git.status ? GIT_STATUS_WORDS[git.status] : null;
  return (
    <>
      <TooltipButton
        label={compare ? "Hide changes since the last commit" : `Changes since the last commit${word ? ` (${word})` : ""}`}
        aria-pressed={compare}
        className={cn("relative", compare && "bg-accent")}
        onClick={() => git.onMode(compare ? null : "compare")}
      >
        <GitCompareArrowsIcon />
        {git.status ? (
          <span className="absolute top-1 right-1 size-1.5 rounded-full bg-amber-500" aria-hidden />
        ) : null}
      </TooltipButton>
      {git.canBlame ? (
        <TooltipButton
          label={blame ? "Hide blame" : "Blame: who last changed each line"}
          aria-pressed={blame}
          className={cn(blame && "bg-accent")}
          onClick={() => git.onMode(blame ? null : "blame")}
        >
          <GitCommitHorizontalIcon />
        </TooltipButton>
      ) : null}
    </>
  );
}
