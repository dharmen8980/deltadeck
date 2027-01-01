// Names of events that cross a process boundary. Must match the server exactly: never change a
// value. The desktop menu's window events live in lib/desktop/contract.ts. No imports.

/** Server-sent events on /api/events (server/deltadeck/api/events.py; published via Store.publish_event). */
export const SSE_EVENTS = {
  /** the tree or files changed */
  change: "change",
  /** the "seen" (changes history) records changed */
  seen: "seen",
  /** a folder's hidden-file settings changed */
  hiding: "hiding",
} as const;
