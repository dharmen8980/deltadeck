// Keys of the UI prefs saved in localStorage. Saved values outlive releases: never change a value
// (a renamed key silently loses the user's choice). No imports: shared by tested lib modules.

export const STORAGE_KEYS = {
  sort: "viewer.sort",
  kinds: "viewer.kinds",
  changedOnly: "viewer.changedOnly",
  editMode: "viewer.editMode",
  codeTheme: "viewer.codeTheme",
  sidebarWidth: "viewer.sidebarWidth",
  tocWidth: "viewer.tocWidth",
  readingWidth: "viewer.readingWidth",
  /** predates the `viewer.*` prefs: renaming it would lose saved options */
  pdfOptions: "ldv.pdf-options",
} as const;

/** The editor's line-wrap pref, kept apart for documents (markdown, mermaid) and code. */
export const editWrapKey = (mode: "doc" | "code") => `viewer.editWrap.${mode}`;

/** Fields the app adds to window.history.state entries. */
export const HISTORY_STATE_KEYS = {
  /** the entry's position in the app's history (lib/history-index.ts) */
  index: "ddIdx",
} as const;
