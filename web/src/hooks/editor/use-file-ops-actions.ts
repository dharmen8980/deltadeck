"use client";

import { useCallback } from "react";
import { toast } from "sonner";
import { errorMessage, hasStatus, HTTP, type AppConfig } from "@/lib/api";
import { OWN_MOVE_TTL_MS } from "@/lib/edit/constants";
import { editApi } from "@/lib/edit/edit-api";
import { joinPath as join } from "@/lib/edit/file-ops-plan";
import { validateName, type NameRules } from "@/lib/edit/name-rules";
import { uploadProblem } from "@/lib/edit/upload-rules";
import { pluralSuffix } from "@/lib/files/format";
import { basename, dirname } from "@/lib/files/paths";
import { COMMON_MESSAGES } from "@/lib/messages/common";
import { ownMoves } from "@/components/editor/edit-context";
import type { ConfirmState, NameState } from "./file-ops-types";

export interface FileOpsActionDeps {
  config: AppConfig;
  rules: NameRules;
  refresh: () => Promise<void>;
  onMoved: (from: string, to: string) => void;
  onRemoved: (path: string) => void;
  onCreated: (path: string, isDir: boolean) => void;
  onOpen: (path: string) => void;
  setConfirm: (c: ConfirmState | null) => void;
  setNameState: (s: NameState | null) => void;
  setBusy: (b: boolean) => void;
}

/** The file operations behind the tree, header and editor menus, with their toasts and Undo. */
export function useFileOpsActions(deps: FileOpsActionDeps) {
  const { config, rules, refresh, onMoved, onRemoved, onCreated, onOpen, setConfirm, setNameState, setBusy } = deps;

  const doMove = useCallback(
    async function move(from: string, to: string, opts: { undo?: boolean; overwrite?: boolean; isDir?: boolean } = {}): Promise<void> {
      ownMoves.add(from);
      const verb = dirname(from) === dirname(to) ? "Renamed" : "Moved";
      try {
        await editApi.move(from, to, { overwrite: opts.overwrite });
        onMoved(from, to);
        refresh();
        toast.success(opts.undo ? "Moved back" : verb, {
          description: `${from} → ${to}`,
          action: opts.undo
            ? undefined
            : {
                label: COMMON_MESSAGES.undo,
                onClick: () => void move(to, from, { undo: true, isDir: opts.isDir }),
              },
        });
      } catch (e) {
        if (hasStatus(e, HTTP.CONFLICT) && !opts.overwrite && !opts.isDir) {
          toast.error("Something already exists there", {
            description: `${to}: ${errorMessage(e)}`,
            action: {
              label: "Replace",
              onClick: () =>
                setConfirm({
                  title: "Replace the existing file?",
                  description: `${to} will be replaced by ${from}. The replaced file is kept in its version history.`,
                  label: "Replace",
                  destructive: true,
                  run: () => void move(from, to, { ...opts, overwrite: true }),
                }),
            },
          });
        } else {
          toast.error(`Could not move ${basename(from)}`, { description: errorMessage(e) });
        }
      } finally {
        setTimeout(() => ownMoves.delete(from), OWN_MOVE_TTL_MS);
      }
    },
    [onMoved, refresh, setConfirm],
  );

  const doUpload = useCallback(
    async (dir: string, files: File[]) => {
      const problems: string[] = [];
      const ok: File[] = [];
      for (const f of files) {
        const p = uploadProblem(f, config);
        if (p) problems.push(p);
        else ok.push(f);
      }
      if (problems.length) toast.error(`${problems.length} file(s) not uploaded`, { description: problems.join("\n") });
      if (!ok.length) return;
      const id = toast.loading(`Uploading ${ok.length} file${pluralSuffix(ok.length)}...`);
      try {
        const r = await editApi.upload(dir, ok);
        refresh();
        const paths = r.paths ?? [];
        toast.success(`Uploaded ${paths.length} file${pluralSuffix(paths.length)} to ${dir || "the root"}`, {
          id,
          description: paths.join("\n"),
          action: paths.length === 1 ? { label: COMMON_MESSAGES.open, onClick: () => onOpen(paths[0]) } : undefined,
        });
      } catch (e) {
        toast.error("Upload failed", { id, description: errorMessage(e) });
      }
    },
    [config, refresh, onOpen],
  );

  const doRemove = useCallback(
    async (path: string) => {
      try {
        const r = await editApi.remove(path);
        onRemoved(path);
        refresh();
        toast.success("Moved to Trash", {
          description: path,
          action: r.trash_id
            ? {
                label: COMMON_MESSAGES.undo,
                onClick: () => {
                  editApi
                    .restoreTrash(r.trash_id)
                    .then(() => {
                      refresh();
                      toast.success("Restored", { description: path, action: { label: COMMON_MESSAGES.open, onClick: () => onOpen(path) } });
                    })
                    .catch((e) => toast.error("Could not restore", { description: errorMessage(e) }));
                },
              }
            : undefined,
        });
      } catch (e) {
        toast.error(`Could not delete ${basename(path)}`, { description: errorMessage(e) });
      }
    },
    [onRemoved, refresh, onOpen],
  );

  /** Create, duplicate or rename from the name dialog's state. */
  const submitName = async (st: NameState | null) => {
    if (!st) return;
    const name = st.value.trim() === st.value ? st.value : st.value.trim();
    const err = validateName(name, rules);
    if (err) return;
    const target = join(st.dir, name);
    setBusy(true);
    try {
      if (st.mode === "newFile") {
        await editApi.saveFile({ path: target, content: "", base_sha256: null, create: true });
        await refresh();
        setNameState(null);
        toast.success("File created", { description: target });
        onCreated(target, false);
      } else if (st.mode === "newFolder") {
        await editApi.mkdir(target);
        // The new folder must be in the tree before navigating to it, or the route is taken for a file.
        await refresh();
        setNameState(null);
        toast.success("Folder created", { description: target });
        onCreated(target, true);
      } else if (st.mode === "duplicate" && st.path) {
        await editApi.copy(st.path, target);
        refresh();
        setNameState(null);
        toast.success("Duplicated", { description: `${st.path} → ${target}`, action: { label: COMMON_MESSAGES.open, onClick: () => onOpen(target) } });
      } else if (st.mode === "rename" && st.path) {
        setNameState(null);
        if (target !== st.path) await doMove(st.path, target, { isDir: st.isDir });
      }
    } catch (e) {
      toast.error(
        st.mode === "newFolder" ? "Could not create the folder" : st.mode === "newFile" ? "Could not create the file" : "Could not duplicate",
        { description: errorMessage(e) },
      );
    } finally {
      setBusy(false);
    }
  };

  return { doMove, doUpload, doRemove, submitName };
}
