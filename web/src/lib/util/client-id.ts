// An id naming this tab to the server, so it can tell our own updates from another tab's in the
// events it sends back. Opaque to the server (at most its CLIENT_ID_MAX, 64 characters).

const BASE_36 = 36;

/** A random UUID; where there is none (not a secure context), a time-and-random id. */
export function newClientId(): string {
  try {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  } catch {
    // not a secure context
  }
  return `${Date.now().toString(BASE_36)}-${Math.random().toString(BASE_36).slice(2)}`;
}
