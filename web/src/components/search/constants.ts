// The search dialog's filters and timings.

/** File-type chips under the input. */
export const TYPE_CHIPS = ["md", "mmd", "docx", "py", "sh", "json", "jsonl", "log", "out", "txt", "csv"];
/** The folder filter's "All folders" value. */
export const ALL_FOLDERS = "__all__";
/** Results asked of the server per query. */
export const SEARCH_RESULT_LIMIT = 50;
/** Typing pause before a query is sent. */
export const SEARCH_DEBOUNCE_MS = 150;
/** While the index is still building, the query is re-sent this often. */
export const SEARCH_RETRY_MS = 1500;
