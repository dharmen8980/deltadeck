"use client";

import { useCallback, useMemo, type Ref } from "react";
import { ARTICLE_CLASS, MarkdownMarkup, markdownComponents } from "@/components/viewers/markdown/markdown-components";
import { MermaidDiagram } from "@/components/viewers/diagrams/mermaid-diagram";
import { useRoute } from "@/hooks/use-route";
import { cn } from "@/lib/utils";

/** md / mmd live preview next to (or instead of) the editor; follows the editor's scroll. */
export function EditorPreview({ path, isMd, text, ref }: { path: string; isMd: boolean; text: string; ref: Ref<HTMLDivElement> }) {
  const { navigate } = useRoute();

  const scrollPreviewTo = useCallback((id: string) => {
    const root = document.querySelector<HTMLElement>("[data-edit-preview]");
    const el =
      root?.querySelector<HTMLElement>(`#${CSS.escape(id)}`) ?? root?.querySelector<HTMLElement>(`#user-content-${CSS.escape(id)}`);
    el?.scrollIntoView({ block: "start" });
  }, []);

  const components = useMemo(
    () => markdownComponents(path, { navigate, selectHeading: scrollPreviewTo, scrollToId: scrollPreviewTo }),
    [path, navigate, scrollPreviewTo],
  );

  return (
    <div ref={ref} className="min-h-0 min-w-0 overflow-auto" aria-label="Preview" data-edit-preview>
      {isMd ? (
        <div className="px-4 py-6 md:px-8">
          <article className={cn(ARTICLE_CLASS, "mx-auto max-w-4xl")}>
            <MarkdownMarkup text={text} components={components} />
          </article>
        </div>
      ) : (
        <div className="p-4">
          {text.trim() ? <MermaidDiagram source={text} variant="file" /> : <p className="text-sm text-muted-foreground">Empty diagram.</p>}
        </div>
      )}
    </div>
  );
}
