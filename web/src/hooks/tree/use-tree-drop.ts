"use client";

import { useRef, type DragEvent } from "react";
import { DRAG_MIME, hasDrag, readDrag, type EditOps } from "@/components/editor/edit-context";
import { useFileDrop } from "@/hooks/use-file-drop";
import { DRAG_EXPAND_DWELL_MS } from "@/lib/files/constants";
import { dirname } from "@/lib/files/paths";

/** Start dragging a tree row (a move inside the tree, or its path as text elsewhere). */
export function startRowDrag(e: DragEvent, path: string, isDir: boolean) {
  e.dataTransfer.setData(DRAG_MIME, JSON.stringify({ path, isDir }));
  e.dataTransfer.setData("text/plain", path);
  e.dataTransfer.effectAllowed = "copyMove";
}

/** The folder a drop at this element goes to, plus the element to highlight. */
function dropTarget(target: EventTarget | null, group: HTMLElement): { dir: string; el: HTMLElement } {
  const t = target instanceof Element ? target : null;
  const dirEl = t?.closest<HTMLElement>("[data-dir]");
  if (dirEl && group.contains(dirEl)) return { dir: dirEl.dataset.dir ?? "", el: dirEl };
  const fileEl = t?.closest<HTMLElement>("[data-path]");
  if (fileEl && group.contains(fileEl)) {
    const dir = dirname(fileEl.dataset.path ?? "");
    const parent = dir ? group.querySelector<HTMLElement>(`[data-dir="${CSS.escape(dir)}"]`) : null;
    return { dir, el: parent ?? group };
  }
  return { dir: "", el: group };
}

/** The drop handlers of the tree's Files group (editing only; none without `ops`): tree rows move
 * into the folder under the pointer, OS files upload there, and a closed folder opens after a dwell. */
export function useTreeDrop(ops: EditOps | null, expanded: Set<string>, onToggle: (path: string, open: boolean) => void) {
  const dropEl = useRef<HTMLElement | null>(null);
  const expandTimer = useRef<{ dir: string; id: ReturnType<typeof setTimeout> } | null>(null);

  const setDropEl = (el: HTMLElement | null) => {
    if (dropEl.current === el) return;
    if (dropEl.current) delete dropEl.current.dataset.drop;
    dropEl.current = el;
    if (el) el.dataset.drop = "true";
  };
  const clearExpandTimer = () => {
    if (expandTimer.current) clearTimeout(expandTimer.current.id);
    expandTimer.current = null;
  };
  const drop = useFileDrop({
    accept: hasDrag,
    effect: (kind) => (kind === "row" ? "move" : "copy"),
    onOver: (e) => {
      const { dir, el } = dropTarget(e.target, e.currentTarget);
      setDropEl(el);
      // Hovering a closed folder for a moment opens it.
      if (dir && !expanded.has(dir)) {
        if (expandTimer.current?.dir !== dir) {
          clearExpandTimer();
          expandTimer.current = { dir, id: setTimeout(() => onToggle(dir, true), DRAG_EXPAND_DWELL_MS) };
        }
      } else clearExpandTimer();
    },
    onLeave: () => {
      setDropEl(null);
      clearExpandTimer();
    },
    onDrop: (e, kind) => {
      const { dir } = dropTarget(e.target, e.currentTarget);
      if (kind === "row") {
        const p = readDrag(e.dataTransfer);
        if (p) ops?.dropMove(p.path, dir, p.isDir);
      } else {
        const files = Array.from(e.dataTransfer.files ?? []);
        if (files.length) ops?.upload(dir, files);
      }
    },
  });
  return ops ? drop : {};
}
