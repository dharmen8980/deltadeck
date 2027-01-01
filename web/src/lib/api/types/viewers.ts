// Shapes of /api/content, /api/text, /api/csv, /api/xlsx, /api/docx (types only).

export interface ContentResponse {
  path: string;
  text: string;
  size: number;
  truncated: boolean;
  /** of the version read (absent on older servers) */
  mtime?: number;
  sha256?: string;
}

export interface TextSegment {
  start: number;
  end: number;
  start_line: number;
  text: string;
}

export interface TextGap {
  start: number;
  end: number;
}

export interface TextResponse {
  path: string;
  size: number;
  segments: TextSegment[];
  gaps: TextGap[];
}

/**
 * One page of a CSV / xlsx preview: the header and data rows from `offset` (header excluded). A
 * page is capped by rows, cells and text (long cells are cut, ending with "…").
 */
export interface TablePageResponse {
  header: string[];
  rows: string[][];
  /** data row (0-based) of rows[0] */
  offset: number;
  /** data rows in all (header excluded) */
  total_rows: number;
  /** this page does not hold every data row */
  truncated: boolean;
  /** rows follow this page */
  has_more: boolean;
  /** rows a page holds (estimated on the last page) */
  page_size: number;
  /** the widest row's length */
  total_cols: number;
  /** rows wider than the shown columns */
  cols_truncated: boolean;
}

export interface CsvResponse extends TablePageResponse {
  /** total_rows is estimated from the bytes per row (a huge file is not read to its end) */
  total_estimated: boolean;
}

export interface XlsxSheet {
  name: string;
  /** data rows (the first row is the header) */
  total_rows: number;
}

/** Every sheet, and one page of sheet `sheet` (the index asked for, clamped to the last). */
export interface XlsxResponse extends TablePageResponse {
  sheets: XlsxSheet[];
  sheet: number;
}

/** /api/docx: a Word document converted on the server (view-only, sanitized). */
export interface DocxResponse {
  path: string;
  /** sanitized HTML, one top-level element per line; only with format=html */
  html?: string;
  /** the same content as markdown: searched, snapshotted and diffed */
  markdown: string;
  /** [startLine, endLine] (1-based) in `markdown` of each top-level HTML element */
  blocks: [number, number][];
  /** what the conversion left out (unsupported content, dropped images) */
  warnings: string[];
  /** the document was cut at a block boundary (size limit) */
  truncated: boolean;
  images: number;
  images_dropped: number;
  size: number;
  mtime: number;
}
