// The viewer's origin (http://127.0.0.1:<port>): the one place navigation, requests and the
// bridge's /pdf jobs may go. Set once the server's port is known; "" blocks everything.

let viewerOrigin = "";

export const setViewerOrigin = (o: string) => void (viewerOrigin = o);
export const getViewerOrigin = () => viewerOrigin;

/** Same scheme family (http~ws), host and port as `origin`. */
export function sameOrigin(url: string, origin = viewerOrigin): boolean {
  if (!origin) return false;
  try {
    const u = new URL(url), o = new URL(origin);
    const scheme = u.protocol === "ws:" ? "http:" : u.protocol === "wss:" ? "https:" : u.protocol;
    return scheme === o.protocol && u.host === o.host;
  } catch {
    return false;
  }
}
