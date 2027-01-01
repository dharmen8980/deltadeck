// Query parameters of the app's own URLs. Links are shared and bookmarked, and the server builds
// /print URLs for /api/pdf: never change a value. No imports: shared by tested lib modules.

/** The viewer page: "/?p=<path>&hl=<query>&hll=<line text>#<hash>". */
export const ROUTE_PARAM = {
  path: "p",
  /** the search query to highlight */
  highlight: "hl",
  /** text of the chosen search-match line (which occurrence to scroll to) */
  highlightLine: "hll",
} as const;

/** The print page (/print) and /api/pdf: paper, orientation and table of contents. */
export const PDF_PARAM = {
  paper: "paper",
  orientation: "orientation",
  toc: "toc",
} as const;
