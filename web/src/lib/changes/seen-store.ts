// History for "Changed since you last looked", kept by the viewer server in its data dir
// (`/api/seen*`, server/deltadeck/seen.py), namespaced by the root folder's full path, so every
// browser and tab on that server shares it. Writes carry the per-launch X-Root-Token and a JSON
// body (same gate as /api/roots). Every request names the root it is for; the server refuses
// a mismatch (409) after a folder switch. Every method swallows its errors (console.debug) and
// resolves a harmless value; the feature just degrades.
//
// No `@/` imports (relative `.ts` ones are fine): the unit tests run this file directly under node.

import { qsAlways } from "../api/query.ts";
import { API_ROUTES } from "../api/routes.ts";
import { newClientId } from "../util/client-id.ts";
import { seenTransport } from "./seen-transport.ts";
import type { ChangeStore, SeenRecord, Snapshot, StoreOptions } from "./seen-types.ts";

const ROUTES = API_ROUTES.seen;

/**
 * null when the server does not keep the history (an older server, the data dir overlaps the
 * folder, the database cannot be opened) or cannot be reached: the feature turns off.
 * The first loadSeen() returns the records fetched here.
 */
export async function openChangeStore(root: string, opts: StoreOptions): Promise<ChangeStore | null> {
  const clientId = newClientId();
  const { bodyOf, fitsKeepalive, call } = seenTransport(root, clientId, opts);

  const q = (params: Record<string, string>) => qsAlways({ root, ...params });

  let since: number | null = null;
  const loadAll = async () => {
    const r = await call<{ records: SeenRecord[]; since?: number }>("GET", `${ROUTES.base}${q({})}`);
    if (typeof r.since === "number") since = r.since;
    return new Map(r.records.map((x) => [x.path, x]));
  };

  let first: Map<string, SeenRecord> | null;
  try {
    first = await loadAll();
  } catch (e) {
    console.debug("changes: history unavailable", e);
    return null;
  }

  // One snapshot request per path while it loads (the change banner asks again when the tracker
  // updates meanwhile, e.g. as the file left is committed); a write to that path starts over.
  const snapshots = new Map<string, Promise<Snapshot | null>>();
  const snapshotOf = (path: string) => {
    let p = snapshots.get(path);
    if (!p) {
      const req = call<{ snapshot: Snapshot | null }>("GET", `${ROUTES.snapshot}${q({ path })}`).then((r) => r.snapshot);
      const done = () => {
        if (snapshots.get(path) === req) snapshots.delete(path);
      };
      req.then(done, done);
      snapshots.set(path, req);
      p = req;
    }
    return p;
  };

  const fallback = (v: { path: string; mtime: number; size: number }): SeenRecord => ({
    root,
    path: v.path,
    mtime: v.mtime,
    size: v.size,
    viewedAt: Date.now(),
  });

  return {
    root,
    clientId,
    get since() {
      return since;
    },
    async loadSeen() {
      if (first) {
        const m = first;
        first = null;
        return m;
      }
      try {
        return await loadAll();
      } catch (e) {
        console.debug("changes: loadSeen failed", e);
        return new Map();
      }
    },
    async getSeen(paths) {
      if (!paths.length) return [];
      try {
        return (await call<{ records: SeenRecord[] }>("POST", ROUTES.get, { paths })).records;
      } catch (e) {
        console.debug("changes: getSeen failed", e);
        return [];
      }
    },
    async getSnapshot(path, o) {
      try {
        return await snapshotOf(path);
      } catch (e) {
        if (o?.throwOnError) throw e;
        console.debug("changes: getSnapshot failed", e);
        return null;
      }
    },
    async commit(v, o) {
      snapshots.delete(v.path);
      try {
        let body: Record<string, unknown> = { path: v.path, mtime: v.mtime, size: v.size };
        if (v.text !== undefined) body.text = v.text; // absent: leave the snapshot alone
        // Page going away with a body over the keepalive cap: send the digest of the text instead.
        if (o?.keepalive && typeof v.text === "string" && v.textSha256 && !fitsKeepalive(bodyOf(body))) {
          body = { path: v.path, mtime: v.mtime, size: v.size, textSha256: v.textSha256 };
        }
        return (await call<{ record: SeenRecord }>("POST", ROUTES.commit, body, o?.keepalive)).record;
      } catch (e) {
        console.debug("changes: commit failed", e);
        return fallback(v);
      }
    },
    async markSeen(entries) {
      if (!entries.length) return [];
      for (const e of entries) snapshots.delete(e.path);
      try {
        return (await call<{ records: SeenRecord[] }>("POST", ROUTES.mark, { entries })).records;
      } catch (e) {
        console.debug("changes: markSeen failed", e);
        return entries.map(fallback);
      }
    },
    async forget(paths) {
      if (!paths.length) return;
      for (const p of paths) snapshots.delete(p);
      try {
        await call("POST", ROUTES.forget, { paths });
      } catch (e) {
        console.debug("changes: forget failed", e);
      }
    },
    async rename(from, to) {
      if (!from || from === to) return;
      snapshots.delete(from);
      snapshots.delete(to);
      try {
        await call("POST", ROUTES.rename, { from, to });
      } catch (e) {
        console.debug("changes: rename failed", e);
      }
    },
    async clear() {
      snapshots.clear();
      try {
        const r = await call<{ since?: number }>("POST", ROUTES.clear, {});
        if (typeof r.since === "number") since = r.since;
        return true;
      } catch (e) {
        console.debug("changes: clear failed", e);
        return false;
      }
    },
  };
}
