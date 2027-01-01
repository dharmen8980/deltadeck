// Which viewer shows a file, by its kind (lib/files/file-kinds.ts). The viewers are in the main
// bundle, so a file shows without waiting for a chunk; what is heavy inside them loads on first
// use: mermaid (lib/diagrams/mermaid-render.ts), Shiki grammars (lib/highlight/loader.ts), and
// CodeMirror only with the editor (components/edit/editor-pane.tsx).

import type { ComponentType } from "react";
import type { FileKind } from "@/lib/api";
import { BinaryViewer } from "./binary/binary-viewer";
import { CodeViewer } from "./code/code-viewer";
import type { ViewerProps } from "./common";
import { DocxViewer } from "./docx/docx-viewer";
import { ImageViewer } from "./image/image-viewer";
import { JsonViewer } from "./json/json-viewer";
import { MarkdownViewer } from "./markdown/markdown-viewer";
import { MermaidViewer } from "./diagrams/mermaid-viewer";
import { PdfViewer } from "./pdf/pdf-viewer";
import { CsvViewer } from "./table/csv-viewer";
import { XlsxViewer } from "./table/xlsx-viewer";
import { TextViewer } from "./text/text-viewer";

export const VIEWERS: Record<FileKind, ComponentType<ViewerProps>> = {
  markdown: MarkdownViewer,
  mermaid: MermaidViewer,
  image: ImageViewer,
  pdf: PdfViewer,
  json: JsonViewer,
  csv: CsvViewer,
  xlsx: XlsxViewer,
  docx: DocxViewer,
  code: CodeViewer,
  text: TextViewer,
  binary: BinaryViewer,
};

/** An unknown kind (a newer server) shows as text. */
export const FALLBACK_VIEWER = TextViewer;
