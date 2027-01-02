"use client";

import { useCallback } from "react";
import { FileXIcon } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { ChangeBanner, ChangesDiff, type BannerMode } from "@/components/changes/change-banner";
import { BlameView } from "@/components/git/blame-view";
import { useGit, useGitCompare } from "@/components/git/git-context";
import { HiddenNotice, ProtectedFileView } from "@/components/hiding/protected-file";
import { useFileReview } from "@/components/review/basket-context";
import { BasketAddAll } from "@/components/review/basket-menu";
import { BasketTargets } from "@/components/review/basket-targets";
import { ViewerError, ViewerLoading } from "@/components/viewers/common";
import { FALLBACK_VIEWER, VIEWERS } from "@/components/viewers/registry";
import { FileChangeContext, useFileChanges } from "@/hooks/changes/use-file-changes";
import type { AsyncState } from "@/hooks/use-async";
import { errorMessage, errorStatus, errorTitle, hasStatus, HTTP, type FileInfo } from "@/lib/api";

/** The open file: its viewer under the change banner, diff and blame of the change and git views,
 * or why it cannot be shown (deleted, refused, not found). */
export function FileView({
  path,
  reloadKey,
  deleted,
  state,
}: {
  path: string;
  reloadKey: number;
  deleted: boolean;
  state: AsyncState<FileInfo | null>;
}) {
  const { data: file, error, loading } = state;
  // Hidden files (dotfiles, git-ignored, ignore list, protected) get no change tracking, git views or basket.
  const hidden = file?.hidden;
  const tracked = file && !deleted && !hidden ? file : null;
  // Hooks first: the early returns below would skip them.
  const fc = useFileChanges(tracked);
  // ---------- git: the diff against the last commit, or blame (only with git_enabled) ----------
  const git = useGit();
  const setGitView = git?.setView;
  const mode = git?.view?.path === path && !hidden ? git.view.mode : null;
  const entry = git?.byPath.get(path) ?? null;
  const gone = deleted || (!file && hasStatus(error, HTTP.NOT_FOUND));
  const deletedInGit = gone && entry?.status === "D";
  const closeGit = useCallback(() => setGitView?.(null), [setGitView]);
  const live = gone ? null : file;
  const version = `${live ? `${live.mtime}:${live.size}` : "gone"}:${entry?.status ?? "-"}:${git?.status?.head ?? "-"}:${reloadKey}`;
  const gfc = useGitCompare(path, live, Boolean(git) && !hidden && ((mode === "compare" && Boolean(live)) || deletedInGit), version, closeGit);
  const onMode = useCallback(
    (m: BannerMode) => setGitView?.(m === "git" ? { path, mode: "compare" } : null),
    [setGitView, path],
  );
  // The review basket: the changes on screen (the git comparison's while it is shown, none under blame).
  const review = useFileReview(tracked, mode === "blame" ? null : (gfc ?? fc));
  const addAll = review && file ? <BasketAddAll review={review} path={file.path} /> : null;
  if (deletedInGit && gfc) {
    return (
      <FileChangeContext.Provider value={gfc}>
        <ChangeBanner state={gfc} git={gfc} kind={entry?.kind ?? "text"} />
        <ChangesDiff state={gfc} git={gfc} />
      </FileChangeContext.Provider>
    );
  }
  if (deleted) {
    return (
      <div className="p-6">
        <Alert>
          <FileXIcon />
          <AlertTitle>This file was deleted or moved</AlertTitle>
          <AlertDescription>
            <code className="text-xs">{path}</code> no longer exists on disk. Pick another file from the tree or search.
          </AlertDescription>
        </Alert>
      </div>
    );
  }
  if (!file) {
    if (error) {
      return (
        <ViewerError
          title={errorTitle(error, { [HTTP.FORBIDDEN]: "Access refused", [HTTP.NOT_FOUND]: "Not found" }, "Could not open this file")}
          message={
            errorStatus(error) === HTTP.FORBIDDEN
              ? "This path is outside the viewer root or matches the deny list, so the server refuses to serve it."
              : errorMessage(error)
          }
        />
      );
    }
    return loading ? <ViewerLoading /> : null;
  }
  if (hidden === "deny") return <ProtectedFileView file={file} reloadKey={reloadKey} />;
  const Viewer = VIEWERS[file.kind] ?? FALLBACK_VIEWER;
  const blame = mode === "blame";
  const shown = blame ? null : (gfc ?? fc);
  const diffing = Boolean(shown?.changed && shown.showDiff);
  return (
    <FileChangeContext.Provider value={shown}>
      {hidden ? <HiddenNotice reason={hidden} /> : null}
      {gfc && !blame ? (
        <ChangeBanner state={gfc} git={gfc} kind={file.kind} onMode={fc?.changed ? onMode : undefined} actions={addAll} />
      ) : fc?.changed && !blame ? (
        <ChangeBanner state={fc} kind={file.kind} onMode={git ? onMode : undefined} actions={addAll} />
      ) : null}
      {blame ? <BlameView path={file.path} version={version} onClose={closeGit} /> : null}
      {shown && diffing ? <ChangesDiff state={shown} git={gfc ?? undefined} /> : null}
      {/* Stays mounted under the diff: scroll position and rendered diagrams survive the toggle. */}
      <BasketTargets review={review} hidden={diffing || blame}>
        <Viewer key={file.path} file={file} reloadKey={reloadKey} />
      </BasketTargets>
    </FileChangeContext.Provider>
  );
}
