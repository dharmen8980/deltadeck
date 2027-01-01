// A folder's hidden-file settings (/api/hiding*, server/deltadeck/hiding.py): the user's patterns,
// the exact paths they showed or hid, and whether git-ignored files are hidden. Kept by the server
// in its data dir (never in the folder), shared by every tab and browser on that server, and
// allowed in read-only mode. Writes go through the roots gate (X-Root-Token, JSON body), like
// /api/seen. Every request names the root it is for; the server answers 409 after a folder switch.

import { ApiError, type HiddenCount, type HiddenItems, type HidingState, type HidingUpdate, type HidingUpdateResult } from "@/lib/api";
import { qsRepeat } from "@/lib/api/query";
import { API_ROUTES } from "@/lib/api/routes";
import { COUNT_BATCH, OWN_ECHO_MS, PATH_BATCH } from "@/lib/hiding/constants";
import { partialMessage } from "@/lib/hiding/hidden-items";
import { optimisticHide, settleOptimistic, unhideOptimistic } from "@/lib/hiding/optimistic";
import { setHidingState } from "@/lib/hiding/state-store";
import { request } from "@/lib/roots/roots-api";
import { newClientId } from "@/lib/util/client-id";
import { pluralSuffix } from "@/lib/files/format";

/** Sent with every update and echoed in the SSE "hiding" event. */
export const hidingClientId = newClientId();

const rootQs = (root: string) => `root=${encodeURIComponent(root)}`;

export function getHiding(root: string, signal?: AbortSignal): Promise<HidingState> {
  return request<HidingState>("GET", `${API_ROUTES.hiding.base}?${rootQs(root)}`, undefined, signal);
}

/** Updates are sent one at a time, in order: quick clicks (hide, then show again) reach the server
 * as made, so the last click wins. A batched change holds its place in the queue for all its
 * requests, so another click's request never lands between them. */
let queue: Promise<unknown> = Promise.resolve();

function enqueue<T>(fn: () => Promise<T>): Promise<T> {
  const p = queue.then(fn);
  queue = p.catch(() => undefined);
  return p;
}

let ownUntil = 0;

export function ownUpdateRecent(): boolean {
  return Date.now() < ownUntil;
}

async function send(root: string, body: HidingUpdate): Promise<HidingUpdateResult> {
  ownUntil = Number.POSITIVE_INFINITY; // in flight
  try {
    const res = await request<HidingUpdateResult>("POST", API_ROUTES.hiding.update, { ...body, root, client: hidingClientId });
    const { applied: _applied, ...state } = res;
    setHidingState(state);
    return res;
  } finally {
    ownUntil = Date.now() + OWN_ECHO_MS;
  }
}

/** Applies the update and stores the returned state. Throws ApiError (400: the message names the problem). */
export function updateHiding(root: string, body: HidingUpdate): Promise<HidingUpdateResult> {
  return enqueue(() => send(root, body));
}

/** Several updates' applied lists as one (pending if any was). */
export function mergeApplied(list: HidingUpdateResult["applied"][]): HidingUpdateResult["applied"] {
  const hidden = list.flatMap((a) => a.hidden);
  const shown = list.flatMap((a) => a.shown);
  const truncated = list.some((a) => a.truncated);
  const pending = list.some((a) => a.pending);
  return { hidden, shown, ...(truncated ? { truncated } : {}), ...(pending ? { pending } : {}) };
}

/** show or hide many paths, PATH_BATCH per request, in order and in one queue slot; the last state
 * plus every batch's applied. A failed batch stops the rest; its error says how many were changed. */
function batched(root: string, key: "show" | "hide", paths: string[]): Promise<HidingUpdateResult> {
  return enqueue(async () => {
    let last: HidingUpdateResult | null = null;
    const applied: HidingUpdateResult["applied"][] = [];
    for (let i = 0; i === 0 || i < paths.length; i += PATH_BATCH) {
      try {
        last = await send(root, { [key]: paths.slice(i, i + PATH_BATCH) });
      } catch (e) {
        if (i && e instanceof ApiError) throw new ApiError(e.status, partialMessage(i, paths.length, e.message), e.body);
        throw e;
      }
      applied.push(last.applied);
    }
    return { ...last!, applied: mergeApplied(applied) };
  });
}

/** Hides `paths`; the sidebar drops them at once (optimistic), before the server's change event. */
export function hidePaths(root: string, paths: string[]): Promise<HidingUpdateResult> {
  const token = optimisticHide(paths);
  return settleOptimistic(token, batched(root, "hide", paths));
}

export function showPaths(root: string, paths: string[]): Promise<HidingUpdateResult> {
  unhideOptimistic(paths);
  return batched(root, "show", paths);
}

/** Turns hiding git-ignored files on or off. `visible`: the git-ignored items the sidebar lists
 * now that hiding them drops (not ones the user showed: a show choice can outlive it); they leave
 * the sidebar at once, each until the tree no longer lists it. */
export function setHideGit(root: string, on: boolean, visible: string[] = []): Promise<HidingUpdateResult> {
  return setHideFlag(root, "hide_git", on, visible);
}

/** Turns hiding dotfiles (names starting with ".") on or off; `visible` as for setHideGit. */
export function setHideDot(root: string, on: boolean, visible: string[] = []): Promise<HidingUpdateResult> {
  return setHideFlag(root, "hide_dot", on, visible);
}

function setHideFlag(root: string, key: "hide_git" | "hide_dot", on: boolean, visible: string[]): Promise<HidingUpdateResult> {
  if (!on) {
    unhideOptimistic(visible);
    return updateHiding(root, { [key]: on });
  }
  return settleOptimistic(optimisticHide(visible), updateHiding(root, { [key]: on }));
}
export const addRule = (root: string, pattern: string) => updateHiding(root, { add_rules: [pattern] });
export const removeRule = (root: string, pattern: string) => updateHiding(root, { remove_rules: [pattern] });

/** The Hidden files dialog's rows. The server asks git first (throttled). */
export function getItems(root: string, signal?: AbortSignal): Promise<HiddenItems> {
  return request<HiddenItems>("GET", `${API_ROUTES.hiding.items}?${rootQs(root)}`, undefined, signal);
}

/** Bounded file counts below hidden items, COUNT_BATCH paths per request. Missing or refused paths are left out. */
export async function getCounts(root: string, paths: string[], signal?: AbortSignal): Promise<Record<string, HiddenCount>> {
  const out: Record<string, HiddenCount> = {};
  for (let i = 0; i < paths.length; i += COUNT_BATCH) {
    const qs = qsRepeat("path", paths.slice(i, i + COUNT_BATCH));
    const res = await request<{ counts: Record<string, HiddenCount> }>("GET", `${API_ROUTES.hiding.count}?${rootQs(root)}${qs}`, undefined, signal);
    Object.assign(out, res.counts);
  }
  return out;
}

/** "3 items hidden, 1 shown" (null when nothing changed). */
export function appliedSummary(applied: HidingUpdateResult["applied"]): string | null {
  const n = (k: number) => `${k.toLocaleString()}${applied.truncated ? "+" : ""} item${pluralSuffix(k)}`;
  const parts: string[] = [];
  if (applied.hidden.length) parts.push(`${n(applied.hidden.length)} hidden`);
  if (applied.shown.length) parts.push(`${n(applied.shown.length)} shown`);
  return parts.length ? parts.join(", ") : null;
}
