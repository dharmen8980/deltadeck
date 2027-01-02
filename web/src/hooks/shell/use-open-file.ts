"use client";

import { useEffect, useRef, useState } from "react";
import { useAsync, type AsyncState } from "@/hooks/use-async";
import type { FileInfo, TreeResponse } from "@/lib/api";
import { peekFileInfo, startOpening } from "@/lib/files/file-cache";
import { loadFileInfo } from "@/lib/files/load-file-info";
import { replacedCachedVersion, type ShownVersion } from "@/lib/shell/file-version";

/** The open file's metadata (`fileKey`: "" for none) and `viewBump`, which reloads the viewer when a
 * cached version on screen was replaced by a newer one. */
export function useOpenFile(
  fileKey: string,
  reloadKey: number,
  revealEnabled: boolean,
  tree: TreeResponse | null,
): { fileState: AsyncState<FileInfo | null>; viewBump: number } {
  // A protected file is refused (403); with reveal on, ask again for its metadata only
  // (straight away when the tree already listed it as protected).
  // Opened before: the metadata kept from then renders at once (with the viewers' cached text)
  // and is asked for again; a changed file then reloads the viewer (viewBump).
  const fileState = useAsync<FileInfo | null>(
    fileKey,
    reloadKey,
    (signal) => (fileKey ? loadFileInfo(fileKey, revealEnabled, signal) : Promise.resolve(null)),
    "",
    () => (fileKey ? peekFileInfo(fileKey) : undefined),
    true,
  );
  const [viewBump, setViewBump] = useState(0);
  const reloadKeyRef = useRef(reloadKey);
  useEffect(() => {
    reloadKeyRef.current = reloadKey;
  });
  const shownRef = useRef<ShownVersion | null>(null);
  useEffect(() => {
    const info = fileState.data;
    if (!info) return;
    const prev = shownRef.current;
    const next = { info, reloadKey: reloadKeyRef.current };
    shownRef.current = next;
    // A reload refetches by itself; only a cached version replaced by a newer one needs this.
    if (replacedCachedVersion(prev, next)) setViewBump((n) => n + 1);
  }, [fileState.data]);
  // Opened for the first time: its text is asked for alongside the metadata (the kind is the
  // tree's), and the viewer joins that request. Files not in the tree (hidden, protected) wait.
  const treeRef = useRef(tree);
  useEffect(() => {
    treeRef.current = tree;
  });
  useEffect(() => {
    if (!fileKey || peekFileInfo(fileKey)) return;
    const entry = treeRef.current?.files.find((f) => f.path === fileKey);
    if (!entry) return;
    const ctrl = new AbortController();
    startOpening(entry, ctrl.signal);
    return () => ctrl.abort();
  }, [fileKey]);

  return { fileState, viewBump };
}
