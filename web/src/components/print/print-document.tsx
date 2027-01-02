"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { api, errorMessage, type AppConfig, type DocxResponse, type FileInfo } from "@/lib/api";
import { formatTime } from "@/lib/files/format";
import { basename } from "@/lib/files/paths";
import type { TocHeading } from "@/components/outline/toc";
import { DocxMarkup, docxComponents } from "@/components/viewers/docx/docx-viewer";
import { ARTICLE_CLASS, MarkdownMarkup, markdownComponents } from "@/components/viewers/markdown/markdown-components";
import { MermaidDiagram } from "@/components/viewers/diagrams/mermaid-diagram";
import { PDF_PARAM, ROUTE_PARAM } from "@/lib/constants/url-params";
import { nextFrame, sleep } from "@/lib/util/scheduling";
import { contentBox, firstHeading, fitFiguresAfterHeadings, pageCss, prefersLandscape, svgSize } from "@/lib/print/layout";

declare global {
  interface Window {
    __PDF_READY__?: boolean;
    __PDF_ERRORS__?: { mermaid: number; images: number; blocked_images: number; fatal?: string };
    __PDF_TITLE__?: string;
    __PDF_ORIENTATION__?: "portrait" | "landscape";
  }
}

/** Poll interval while diagrams, highlighted code and images are still loading. */
const PENDING_POLL_MS = 100;
/** Extra wait after the last frames, for failed images to swap to their placeholders. */
const SETTLE_MS = 50;

interface Loaded {
  config: AppConfig;
  file: FileInfo;
  /** the markdown or mermaid source; a .docx's converted markdown */
  text: string;
  /** a .docx: its converted HTML is printed */
  docx: DocxResponse | null;
}

export function PrintDocument() {
  const sp = useSearchParams();
  const path = sp.get(ROUTE_PARAM.path) ?? "";
  const paperKey = sp.get(PDF_PARAM.paper) === "letter" ? "letter" : "a4";
  const orientationParam = sp.get(PDF_PARAM.orientation);
  const autoOrientation = orientationParam === "auto";
  // orientation=auto: portrait, except a standalone diagram that prints larger in landscape
  const [autoLandscape, setAutoLandscape] = useState<boolean | null>(null);
  const landscape = orientationParam === "landscape" || (autoOrientation && autoLandscape === true);
  const withToc = sp.get(PDF_PARAM.toc) === "1" || sp.get(PDF_PARAM.toc) === "true";

  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [fatal, setFatal] = useState<string | null>(null);
  const [headings, setHeadings] = useState<TocHeading[] | null>(null);
  const docRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!path) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setFatal("no document path given");
      return;
    }
    const ctrl = new AbortController();
    Promise.all([api.config(ctrl.signal), api.file(path, ctrl.signal)])
      .then(async ([config, file]) => {
        if (file.kind === "docx") {
          const docx = await api.docx(path, ctrl.signal);
          return { config, file, text: docx.markdown, docx };
        }
        return { config, file, text: (await api.content(path, ctrl.signal)).text, docx: null };
      })
      .then((l) => setLoaded(l))
      .catch((e) => {
        if (!ctrl.signal.aborted) setFatal(errorMessage(e) || "could not load the document");
      });
    return () => ctrl.abort();
  }, [path]);

  const isMermaid = loaded?.file.kind === "mermaid";
  const heading = useMemo(
    () => (loaded && !isMermaid ? firstHeading(loaded.text) : null),
    [loaded, isMermaid],
  );
  const title = heading?.text || (loaded ? loaded.file.name : basename(path));
  const isDocx = Boolean(loaded?.docx);
  const components = useMemo(
    () => (isDocx ? docxComponents : markdownComponents)(loaded?.file.path ?? path, { print: true }),
    [loaded, path, isDocx],
  );

  // Page box: @page size/margins and the printable height used to scale figures.
  const { contentH } = contentBox(paperKey, landscape);
  const css = pageCss(paperKey, landscape);

  useEffect(() => {
    document.title = title;
    window.__PDF_TITLE__ = title;
  }, [title]);

  // Collect headings for the table of contents (ids come from rehype-slug).
  useLayoutEffect(() => {
    if (!loaded) return;
    // A standalone diagram shares page 1 with the cover: size it to the space left.
    const cover = docRef.current?.querySelector<HTMLElement>(".pdf-cover");
    if (cover) {
      const mb = parseFloat(getComputedStyle(cover).marginBottom) || 0;
      docRef.current?.style.setProperty("--pdf-cover-h", `${Math.ceil(cover.getBoundingClientRect().height + mb)}px`);
    }
    const root = docRef.current?.querySelector("article");
    const hs = Array.from(root?.querySelectorAll<HTMLElement>("h1[id],h2[id],h3[id]") ?? []).map((el) => ({
      id: el.id,
      text: (el.textContent ?? "").trim(),
      level: Number(el.tagName.slice(1)),
    }));
    setHeadings(hs);
  }, [loaded, landscape]);

  // Readiness signal for the PDF exporter.
  useEffect(() => {
    if (fatal) {
      window.__PDF_ERRORS__ = { mermaid: 0, images: 0, blocked_images: 0, fatal };
      window.__PDF_READY__ = true;
      return;
    }
    if (!loaded || headings === null) return;
    let cancelled = false;
    (async () => {
      const root = docRef.current;
      if (!root) return;
      // Diagrams and highlighted code mark themselves data-pdf-pending until done.
      for (;;) {
        if (cancelled) return;
        const pending = root.querySelectorAll("[data-pdf-pending]").length;
        const loadingImgs = Array.from(root.querySelectorAll("img")).filter((i) => !i.complete).length;
        if (!pending && !loadingImgs) break;
        await sleep(PENDING_POLL_MS);
      }
      await document.fonts.ready;
      // orientation=auto for a standalone diagram: pick the orientation that prints it larger.
      if (autoOrientation && autoLandscape === null) {
        const size = isMermaid ? svgSize(root.querySelector<SVGSVGElement>(".pdf-mermaid-file .mermaid-diagram svg")) : null;
        let pick = false;
        if (size) {
          const cover = root.querySelector<HTMLElement>(".pdf-cover");
          pick = prefersLandscape(size, cover ? cover.getBoundingClientRect().height : null, paperKey);
        }
        if (cancelled) return;
        setAutoLandscape(pick); // re-runs this effect with the final page size
        return;
      }
      await Promise.all(Array.from(root.querySelectorAll("img")).map((i) => i.decode().catch(() => undefined)));
      // Let failed images swap to their placeholders and layout settle.
      await nextFrame();
      await nextFrame();
      await sleep(SETTLE_MS);
      if (cancelled) return;
      const article = root.querySelector<HTMLElement>("article");
      if (article) {
        fitFiguresAfterHeadings(article, contentH);
        await nextFrame();
        await nextFrame();
      }
      if (cancelled) return;
      window.__PDF_ORIENTATION__ = landscape ? "landscape" : "portrait";
      const brokenImgs = Array.from(root.querySelectorAll("img")).filter((i) => i.complete && i.naturalWidth === 0);
      window.__PDF_ERRORS__ = {
        mermaid: root.querySelectorAll(".mermaid-error").length,
        images: root.querySelectorAll(".md-image-missing").length + brokenImgs.length,
        blocked_images: root.querySelectorAll(".md-image-blocked").length,
      };
      window.__PDF_READY__ = true;
    })();
    return () => {
      cancelled = true;
    };
  }, [loaded, headings, fatal, autoOrientation, autoLandscape, isMermaid, paperKey, landscape, contentH]);

  const tocItems = (headings ?? []).filter((h) => !(heading?.first && h.level === 1 && h === headings?.[0]));
  const tocMin = Math.min(...tocItems.map((h) => h.level));

  return (
    <div ref={docRef} className="pdf-doc">
      <style>{css}</style>
      {fatal ? (
        <div className="pdf-fatal">
          <h1>Could not export {path || "document"}</h1>
          <p>{fatal}</p>
        </div>
      ) : !loaded ? null : (
        <>
          <header className={`pdf-cover${isMermaid ? " pdf-cover-compact" : ""}`}>
            <h1 className="pdf-title">{title}</h1>
            <dl>
              <div>
                <dt>Path</dt>
                <dd>
                  <code>{`${loaded.config.repo_prefix}${loaded.file.path}`}</code>
                </dd>
              </div>
              <div>
                <dt>Modified</dt>
                <dd>{formatTime(loaded.file.mtime)}</dd>
              </div>
            </dl>
          </header>
          {withToc && tocItems.length > 0 ? (
            <nav className="pdf-toc" aria-label="Table of contents">
              <h2>Contents</h2>
              <ol>
                {tocItems.map((h) => (
                  <li key={h.id} className={`pdf-toc-l${Math.min(h.level - tocMin, 2)}`}>
                    <a href={`#${encodeURIComponent(h.id)}`}>{h.text}</a>
                  </li>
                ))}
              </ol>
            </nav>
          ) : null}
          {isMermaid ? (
            <div className="pdf-mermaid-file">
              <MermaidDiagram source={loaded.text} theme="light" print />
            </div>
          ) : (
            <article className={`${ARTICLE_CLASS} pdf-article${heading?.first ? " pdf-hide-first-h1" : ""}`}>
              {loaded.docx ? (
                <DocxMarkup data={loaded.docx} components={components} />
              ) : (
                <MarkdownMarkup text={loaded.text} components={components} />
              )}
            </article>
          )}
        </>
      )}
    </div>
  );
}
