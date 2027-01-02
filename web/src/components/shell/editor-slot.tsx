"use client";

import { lazy, Suspense } from "react";
import { useEditOps } from "@/components/editor/edit-context";
import { ViewerLoading } from "@/components/viewers/common";

// The editor (and CodeMirror) is only downloaded when someone actually edits.
const EditorPane = lazy(() => import("@/components/editor/editor-pane").then((m) => ({ default: m.EditorPane })));

/** The editor, wired to the History sheet of the file-ops provider. */
export function EditorSlot(props: Omit<React.ComponentProps<typeof EditorPane>, "onOpenHistory">) {
  const ops = useEditOps();
  return (
    <Suspense fallback={<ViewerLoading />}>
      <EditorPane {...props} onOpenHistory={(p) => ops?.openHistory(p)} />
    </Suspense>
  );
}
