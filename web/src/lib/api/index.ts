// `@/lib/api`: the read client, its types and the shared error helpers in one import.
// Relative `.ts` specifiers: reached from tested modules.

export { api } from "./files-api.ts";
export { ApiError, errorMessage } from "./http.ts";
export { errorStatus, errorTitle, hasStatus } from "./errors.ts";
export { HTTP } from "../constants/http-status.ts";
export { isKnownProtected, noteHidden, noteProtected } from "./protected-paths.ts";
export { pdfUrl, rawText, rawUrl, type PdfOptions } from "./raw.ts";
export type * from "./types/config.ts";
export type * from "./types/files.ts";
export type * from "./types/git.ts";
export type * from "./types/hiding.ts";
export type * from "./types/search.ts";
export type * from "./types/viewers.ts";
