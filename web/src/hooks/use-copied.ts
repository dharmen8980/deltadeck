"use client";

import { useCallback, useState } from "react";

/** How long a Copy button shows "Copied". */
export const COPIED_FEEDBACK_MS = 1200;

/** `copied` is true for a moment after `copy(text)` put the text on the clipboard (a failed copy
 * changes nothing). */
export function useCopied(): { copied: boolean; copy: (text: string) => Promise<void> } {
  const [copied, setCopied] = useState(false);
  const copy = useCallback(async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), COPIED_FEEDBACK_MS);
    } catch {
      /* ignore */
    }
  }, []);
  return { copied, copy };
}
