"use client";

import type { DragEvent } from "react";

export interface FileDropOptions<K extends string> {
  /** What is dragged, or null: not a drag this area takes (the browser's default stays). */
  accept: (dt: DataTransfer | null) => K | null;
  /** the drop effect the cursor shows for that kind */
  effect: (kind: K) => DataTransfer["dropEffect"];
  /** a drag of that kind is over the area (every dragover) */
  onOver?: (e: DragEvent<HTMLElement>, kind: K) => void;
  /** the drag left the area, or dropped */
  onLeave: () => void;
  onDrop: (e: DragEvent<HTMLElement>, kind: K) => void;
}

/** The dragover / dragleave / drop handlers of an area that takes drops (OS files, tree rows). A
 * dragleave into a child of the area is not a leave. */
export function useFileDrop<K extends string>({ accept, effect, onOver, onLeave, onDrop }: FileDropOptions<K>) {
  return {
    onDragOver: (e: DragEvent<HTMLElement>) => {
      const kind = accept(e.dataTransfer);
      if (!kind) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = effect(kind);
      onOver?.(e, kind);
    },
    onDragLeave: (e: DragEvent<HTMLElement>) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) onLeave();
    },
    onDrop: (e: DragEvent<HTMLElement>) => {
      const kind = accept(e.dataTransfer);
      onLeave();
      if (!kind) return;
      e.preventDefault();
      onDrop(e, kind);
    },
  };
}
