"use client";

import { useState } from "react";
import type { FileKind } from "@/lib/api";
import { editWrapKey, STORAGE_KEYS } from "@/lib/constants/storage-keys";
import { readChoice, writeItem } from "@/lib/prefs/prefs";

export type EditorMode = "editor" | "split" | "preview";

const MODES = ["editor", "split", "preview"] as const;
const ON_OFF = ["on", "off"] as const;

/**
 * The editor's saved layout (md / mmd: Editor / Split / Preview, `viewer.editMode`) and line wrap
 * (per documents or code, `viewer.editWrap.*`; on by default for documents and plain text).
 */
export function useEditorPrefs(kind: FileKind) {
  const isDoc = kind === "markdown" || kind === "mermaid";
  const [mode, setModeState] = useState<EditorMode>(() => (isDoc ? readChoice(STORAGE_KEYS.editMode, MODES, "split") : "editor"));
  const [wrap, setWrapState] = useState<boolean>(() => {
    const def = isDoc || kind === "text" ? "on" : "off";
    return readChoice(editWrapKey(isDoc ? "doc" : "code"), ON_OFF, def) === "on";
  });

  const setMode = (m: EditorMode) => {
    setModeState(m);
    writeItem(STORAGE_KEYS.editMode, m);
  };
  const setWrap = (w: boolean) => {
    setWrapState(w);
    writeItem(editWrapKey(isDoc ? "doc" : "code"), w ? "on" : "off");
  };

  return { mode, setMode, wrap, setWrap };
}
