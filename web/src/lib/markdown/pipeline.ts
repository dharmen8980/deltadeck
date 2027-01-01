// The markdown viewer's remark/rehype plugins and its image URL policy, kept out of
// the component so tests can run the same pipeline (raw HTML sanitised, external
// images never loaded).

import type { Options } from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeRaw from "rehype-raw";
import rehypeSanitize, { defaultSchema } from "rehype-sanitize";
import rehypeSlug from "rehype-slug";
import type { ChangeMarks } from "../diff/markdown-blocks.ts";
import { isExternal, resolveLink } from "../files/paths.ts";
import { rehypeChangeMarks } from "../diff/rehype-change-marks.ts";

export const MARKDOWN_REMARK_PLUGINS: NonNullable<Options["remarkPlugins"]> = [remarkGfm];

/** Raw HTML parsed, then sanitised (default schema), heading ids, then change marks. */
export function markdownRehypePlugins(marks?: ChangeMarks | null): NonNullable<Options["rehypePlugins"]> {
  // The marks plugin runs after sanitize, which would strip its data attributes.
  return [rehypeRaw, [rehypeSanitize, defaultSchema], rehypeSlug, ...(marks ? [rehypeChangeMarks(marks)] : [])];
}

/** What an image `src` in a document shows: blocked (external), missing, or an in-folder file. */
export type MarkdownImage = { kind: "external" } | { kind: "missing" } | { kind: "file"; path: string };

export function markdownImage(docPath: string, src: string): MarkdownImage {
  if (isExternal(src)) return { kind: "external" };
  const target = resolveLink(docPath, src);
  return target && target.path ? { kind: "file", path: target.path } : { kind: "missing" };
}
