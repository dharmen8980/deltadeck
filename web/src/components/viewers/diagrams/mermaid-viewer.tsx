"use client";

import { useRef, useState } from "react";
import { CodeIcon, ImageIcon } from "lucide-react";
import { useFindSource } from "@/components/find/use-find-source";
import { Button } from "@/components/ui/button";
import { useHighlight } from "@/hooks/use-highlight";
import { useRoute } from "@/hooks/use-route";
import { errorMessage } from "@/lib/api";
import { loadContent, peekContent } from "@/lib/files/file-cache";
import { DOC_SKIP } from "@/lib/find/skip";
import { useAsync } from "@/hooks/use-async";
import { ViewerError, ViewerLoading, type ViewerProps } from "../common";
import { CodeLines } from "../code/code-lines";
import { MermaidDiagram } from "./mermaid-diagram";

export function MermaidViewer({ file, reloadKey }: ViewerProps) {
  const { data, error, loading } = useAsync(
    file.path,
    reloadKey,
    (signal) => loadContent(file, signal),
    "",
    () => peekContent(file),
  );
  const [tab, setTab] = useState<"diagram" | "source">("diagram");
  const { hl, hll } = useRoute();
  const hlRef = useRef<HTMLDivElement>(null);
  useHighlight(hlRef, hl, `${tab}:${data?.text ?? ""}`, hll);
  // Find in the file (components/find/): the diagram's text (labels in HTML or SVG), or the source.
  useFindSource(() => ({ kind: "dom", root: () => hlRef.current, skip: DOC_SKIP }), []);
  if (!data) {
    if (error) return <ViewerError message={errorMessage(error)} file={file} />;
    return loading ? <ViewerLoading /> : null;
  }
  return (
    <div className="print-area p-4 md:p-6">
      <div className="no-print mb-3 flex gap-1">
        <Button size="sm" variant={tab === "diagram" ? "secondary" : "ghost"} onClick={() => setTab("diagram")}>
          <ImageIcon /> Diagram
        </Button>
        <Button size="sm" variant={tab === "source" ? "secondary" : "ghost"} onClick={() => setTab("source")}>
          <CodeIcon /> Source
        </Button>
      </div>
      {tab === "diagram" ? (
        <div ref={hlRef}>
          <MermaidDiagram source={data.text} variant="file" />
        </div>
      ) : (
        <div ref={hlRef} className="rounded-lg border">
          <CodeLines code={data.text} lang={null} />
        </div>
      )}
    </div>
  );
}
