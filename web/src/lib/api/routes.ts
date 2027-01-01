// Server routes and headers the client calls: relative same-origin URLs only. Must match the
// server's routes (server/deltadeck/api/paths.py, api/headers.py, *_routes.py, */routes.py): never change a value
// without changing the server. No imports: shared by tested lib modules.

export const API_ROUTES = {
  config: "/api/config",
  tree: "/api/tree",
  hidden: "/api/hidden",
  file: "/api/file",
  content: "/api/content",
  text: "/api/text",
  raw: "/api/raw",
  csv: "/api/csv",
  xlsx: "/api/xlsx",
  docx: "/api/docx",
  pdf: "/api/pdf",
  search: "/api/search",
  complete: "/api/complete",
  events: "/api/events",
  git: {
    status: "/api/git/status",
    file: "/api/git/file",
    blame: "/api/git/blame",
  },
  edit: {
    file: "/api/edit/file",
    mkdir: "/api/edit/mkdir",
    move: "/api/edit/move",
    copy: "/api/edit/copy",
    delete: "/api/edit/delete",
    trash: "/api/edit/trash",
    trashRestore: "/api/edit/trash/restore",
    trashPurge: "/api/edit/trash/purge",
    history: "/api/edit/history",
    historyContent: "/api/edit/history/content",
    historyRestore: "/api/edit/history/restore",
    upload: "/api/edit/upload",
    audit: "/api/edit/audit",
  },
  roots: {
    base: "/api/roots",
    pick: "/api/roots/pick",
    switch: "/api/roots/switch",
    forget: "/api/roots/forget",
  },
  hiding: {
    base: "/api/hiding",
    update: "/api/hiding/update",
    items: "/api/hiding/items",
    count: "/api/hiding/count",
  },
  seen: {
    base: "/api/seen",
    snapshot: "/api/seen/snapshot",
    get: "/api/seen/get",
    commit: "/api/seen/commit",
    mark: "/api/seen/mark",
    forget: "/api/seen/forget",
    rename: "/api/seen/rename",
    clear: "/api/seen/clear",
  },
} as const;

/** Request headers the server's gates check. */
export const HEADERS = {
  /** the per-launch editing token (/api/edit/*) */
  editToken: "X-Edit-Token",
  /** the per-launch roots token (/api/roots*, /api/hiding*, /api/seen*) */
  rootToken: "X-Root-Token",
  contentType: "Content-Type",
} as const;

export const CONTENT_TYPE_JSON = "application/json";
