// Error messages the API clients show. No imports: shared by tested lib modules.

export const API_MESSAGES = {
  /** a request got no response (network error, server down) */
  unreachable: "Cannot reach the viewer server.",
  /** the same, where the user may not have started the server */
  unreachableHint: "Cannot reach the viewer server. Is `uv run deltadeck` running?",
  /** a file read (viewer) answered 404 */
  notFound: "File not found (404). It may have been deleted or moved.",
  /** a file read for editing answered 404 */
  notFoundShort: "File not found (404).",
} as const;
