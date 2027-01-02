"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Components } from "react-markdown";
import { useFileChange } from "@/hooks/changes/use-file-changes";
import { useFindSource } from "@/components/find/use-find-source";
import { TOC_DOCKED_CLASS, TocInline, TocPanel, type TocHeading } from "@/components/outline/toc";
import { useHighlight } from "@/hooks/use-highlight";
import { useRoute } from "@/hooks/use-route";
import { errorMessage } from "@/lib/api";
import { loadContent, peekContent } from "@/lib/files/file-cache";
import { parseLineHash } from "@/lib/highlight/code-lines";
import { blockMarks, normalizeText } from "@/lib/diff";
import { DOC_SKIP } from "@/lib/find/skip";
import { preloadMermaidFor } from "@/lib/diagrams/mermaid-render";
import { stickyScroll } from "@/lib/layout/sticky-scroll";
import { useAsync } from "@/hooks/use-async";
import { ViewerError, ViewerLoading, type ViewerProps } from "../common";
import { ARTICLE_CLASS, MarkdownMarkup, markdownComponents } from "./markdown-components";

export function MarkdownViewer({ file, reloadKey }: ViewerProps) {
  const { data, error, loading } = useAsync(
    file.path,
    reloadKey,
    // a diagram in the text: its renderer loads while the text is laid out
    (signal) => loadContent(file, signal).then((d) => (preloadMermaidFor(d.text), d)),
    "",
    () => peekContent(file),
  );
  const { hash, hl, hll, navigate, setHash } = useRoute();
  const articleRef = useRef<HTMLElement>(null);
  const [headings, setHeadings] = useState<TocHeading[]>([]);
  const [words, setWords] = useState(0);
  const docPath = file.path;
  const fc = useFileChange();
  const changed = fc?.changed ?? false;
  const markdownDiff = fc?.markdownDiff ?? null;
  const comparedText = fc?.currentText ?? null;
  // Highlights only when the controller compared the very text shown here (both fetch it).
  const marks = useMemo(
    () =>
      changed && markdownDiff && comparedText !== null && data && normalizeText(data.text) === normalizeText(comparedText)
        ? blockMarks(markdownDiff)
        : null,
    [changed, markdownDiff, comparedText, data],
  );

  const scrollToId = useCallback((id: string) => {
    const el = document.getElementById(id) ?? document.getElementById(`user-content-${id}`);
    if (el) el.scrollIntoView({ block: "start" });
  }, []);

  const selectHeading = useCallback(
    (id: string) => {
      setHash(id);
      scrollToId(id);
    },
    [setHash, scrollToId],
  );

  const components = useMemo<Components>(
    () => markdownComponents(docPath, { selectHeading, navigate, scrollToId }),
    [docPath, navigate, selectHeading, scrollToId],
  );

  // Collect headings (ids come from rehype-slug) for the table of contents.
  useEffect(() => {
    const root = articleRef.current;
    if (!root || !data) return;
    const hs = Array.from(root.querySelectorAll<HTMLElement>("h1[id],h2[id],h3[id],h4[id]")).map((el) => ({
      id: el.id,
      text: (el.textContent ?? "").trim(),
      level: Number(el.tagName.slice(1)),
    }));
    setHeadings(hs);
    // Word count of the prose: code blocks and diagrams are left out.
    const prose = root.cloneNode(true) as HTMLElement;
    prose.querySelectorAll("pre, svg").forEach((el) => el.remove());
    setWords((prose.textContent ?? "").split(/\s+/).filter(Boolean).length);
  }, [data]);

  // Scroll to the heading named in the URL hash (initial load and back/forward).
  const scrolledFor = useRef<string>("");
  useEffect(() => {
    if (!data || !hash || parseLineHash(hash) !== null) return;
    const key = `${file.path}#${hash}`;
    if (scrolledFor.current === key) return;
    scrolledFor.current = key;
    const root = articleRef.current;
    if (!root) return;
    // Diagrams and images render after the text and shift the layout: keep the
    // heading in view until things settle (or the user scrolls).
    const find = () => document.getElementById(hash) ?? document.getElementById(`user-content-${hash}`);
    let done = false;
    const stop = stickyScroll(root, () => find()?.getBoundingClientRect() ?? null, {
      onDone: () => {
        done = true;
      },
    });
    return () => {
      // Interrupted before it finished (unmount, StrictMode re-run, reload): allow a retry.
      if (!done) scrolledFor.current = "";
      stop();
    };
  }, [data, hash, file.path]);

  useHighlight(articleRef, hl, data, hll);
  // Find in the file (components/find/): the rendered text, code blocks, tables and diagrams.
  useFindSource(() => ({ kind: "dom", root: () => articleRef.current, skip: DOC_SKIP }), []);

  if (!data) {
    if (error) return <ViewerError message={errorMessage(error)} file={file} />;
    return loading ? <ViewerLoading lines={14} /> : null;
  }

  return (
    <div className="flex gap-2">
      <div className="min-w-0 flex-1 px-4 pt-3 pb-6">
        <div className="print-area max-w-[var(--reading-width,none)]">
          <TocInline headings={headings} words={words} onSelect={selectHeading} />
          <article ref={articleRef} className={ARTICLE_CLASS}>
            <MarkdownMarkup text={data.text} components={components} marks={marks} />
          </article>
        </div>
      </div>
      <TocPanel headings={headings} words={words} onSelect={selectHeading} className={TOC_DOCKED_CLASS} />
    </div>
  );
}
