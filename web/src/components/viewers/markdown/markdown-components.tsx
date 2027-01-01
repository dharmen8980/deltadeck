"use client";

import { useMemo, type ComponentProps, type ReactNode } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import { LinkIcon } from "lucide-react";
import { AppLink } from "@/components/common/app-link";
import type { ChangeMarks } from "@/lib/diff";
import { isExternal, isWebLink, resolveLink } from "@/lib/files/paths";
import { changeAttrs, codeLang, hastText, type HastLike } from "@/lib/markdown/hast";
import { MARKDOWN_REMARK_PLUGINS, markdownRehypePlugins } from "@/lib/markdown/pipeline";
import { MermaidDiagram } from "../diagrams/mermaid-diagram";
import { CodeBlock } from "./code-block";
import { MdImage } from "./md-image";

export interface MarkdownComponentOptions {
  /** Print/PDF mode: no interactive chrome, eager images, in-repo links as plain text. */
  print?: boolean;
  selectHeading?: (id: string) => void;
  navigate?: (path: string, opts?: { hash?: string }) => void;
  scrollToId?: (id: string) => void;
}

export function markdownComponents(docPath: string, opts: MarkdownComponentOptions = {}): Components {
  const { print = false } = opts;
  const selectHeading = opts.selectHeading ?? (() => undefined);
  const navigate = opts.navigate ?? (() => undefined);
  const scrollToId = opts.scrollToId ?? (() => undefined);
  const heading = (Tag: "h1" | "h2" | "h3" | "h4" | "h5" | "h6") =>
    function Heading({ children, id, node: _node, ...rest }: ComponentProps<"h1"> & { node?: unknown }) {
      return (
      <Tag id={id} {...rest}>
        {children}
        {id && !print ? (
          <a
            href={`#${encodeURIComponent(id)}`}
            className="heading-anchor no-print"
            aria-label="Link to this heading"
            onClick={(e) => {
              e.preventDefault();
              selectHeading(id);
            }}
          >
            <LinkIcon className="inline size-4" />
          </a>
        ) : null}
      </Tag>
      );
    };

  return {
    h1: heading("h1"),
    h2: heading("h2"),
    h3: heading("h3"),
    h4: heading("h4"),
    h5: heading("h5"),
    h6: heading("h6"),
    a({ href, children, node: _node, ...rest }) {
      const h = typeof href === "string" ? href : "";
      if (!h) return <span>{children}</span>;
      if (h.startsWith("#")) {
        const id = decodeURIComponent(h.slice(1));
        return (
          <a
            {...rest}
            href={h}
            onClick={(e) => {
              e.preventDefault();
              selectHeading(id);
            }}
          >
            {children}
          </a>
        );
      }
      if (isExternal(h)) {
        if (isWebLink(h)) {
          return (
            <a {...rest} href={h} target="_blank" rel="noreferrer noopener" title={print ? undefined : h}>
              {children}
            </a>
          );
        }
        return (
          <span title={`Unsupported link: ${h}`} className="underline decoration-dotted">
            {children}
          </span>
        );
      }
      const target = resolveLink(docPath, h);
      if (!target) {
        return (
          <span title={`Link points outside the viewer root: ${h}`} className="underline decoration-dotted">
            {children}
          </span>
        );
      }
      const path = target.path || docPath;
      if (print) {
        if (path === docPath && target.hash) return <a href={`#${encodeURIComponent(target.hash)}`}>{children}</a>;
        // A viewer URL is useless inside a PDF: show the in-repo target instead.
        return (
          <span className="pdf-link">
            {children}
            {path !== docPath ? <span className="pdf-link-target"> ({path}{target.hash ? `#${target.hash}` : ""})</span> : null}
          </span>
        );
      }
      return (
        <AppLink
          {...rest}
          path={path}
          hash={target.hash || undefined}
          onOpen={() => {
            navigate(path, { hash: target.hash || undefined });
            if (path === docPath && target.hash) scrollToId(target.hash);
            else window.scrollTo({ top: 0 });
          }}
        >
          {children}
        </AppLink>
      );
    },
    img({ src, alt, title }) {
      return (
        <MdImage src={typeof src === "string" ? src : ""} alt={alt ?? ""} title={title} docPath={docPath} print={print} />
      );
    },
    pre({ node, children }) {
      const n = node as unknown as HastLike | undefined;
      const codeEl = n?.children?.find((c) => c.type === "element" && c.tagName === "code");
      const attrs = changeAttrs(n);
      if (!codeEl) return <pre {...attrs}>{children as ReactNode}</pre>;
      const lang = codeLang(codeEl);
      const code = hastText(codeEl).replace(/\n$/, "");
      const block =
        lang.toLowerCase() === "mermaid" ? (
          <MermaidDiagram source={code} theme={print ? "light" : undefined} print={print} />
        ) : (
          <CodeBlock code={code} lang={lang} />
        );
      // The block replaces the <pre>: carry the change marks on a wrapper.
      return attrs ? <div {...attrs}>{block}</div> : block;
    },
    table({ children, node, ...rest }) {
      return (
        <div className="my-4 w-full overflow-x-auto" {...changeAttrs(node as unknown as HastLike | undefined)}>
          <table {...rest} className="my-0">
            {children}
          </table>
        </div>
      );
    },
  };
}

export const ARTICLE_CLASS =
  "markdown-body prose prose-neutral max-w-none dark:prose-invert prose-headings:scroll-mt-20 prose-a:break-words prose-pre:bg-transparent prose-img:my-4 prose-table:text-sm prose-th:px-3 prose-td:px-3 prose-code:before:content-none prose-code:after:content-none [&_:not(pre)>code]:rounded [&_:not(pre)>code]:bg-muted [&_:not(pre)>code]:px-1 [&_:not(pre)>code]:py-0.5 [&_:not(pre)>code]:text-[0.85em] [&_:not(pre)>code]:font-normal";

export function MarkdownMarkup({
  text,
  components,
  marks,
}: {
  text: string;
  components: Components;
  /** blocks changed since the last view; the print page never passes these */
  marks?: ChangeMarks | null;
}) {
  const rehypePlugins = useMemo(() => markdownRehypePlugins(marks), [marks]);
  return (
    <ReactMarkdown remarkPlugins={MARKDOWN_REMARK_PLUGINS} rehypePlugins={rehypePlugins} components={components}>
      {text}
    </ReactMarkdown>
  );
}
