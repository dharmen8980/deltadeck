// FR-EDITOR-09 (the routing half): a navigation guard stops in-app navigation and
// Back / Forward away from the open file until the prompt calls `proceed`.
// Runs hooks/use-route.ts against a small fake window and History.
import { test } from "node:test";
import assert from "node:assert/strict";

type Entry = { state: unknown; url: string };

const entries: Entry[] = [{ state: null, url: "/" }];
let at = 0;
const popListeners = new Set<() => void>();
/** history.go calls whose popstate has not fired yet (a popstate listener may queue more). */
let pendingMoves = 0;

const location = { pathname: "/", search: "", hash: "" };
function setLocation(url: string) {
  const u = new URL(url, "http://localhost");
  location.pathname = u.pathname;
  location.search = u.search;
  location.hash = u.hash;
}

const history = {
  get state() {
    return entries[at].state;
  },
  pushState(state: unknown, _t: string, url: string) {
    entries.splice(at + 1, entries.length, { state, url });
    at++;
    setLocation(url);
  },
  replaceState(state: unknown, _t: string, url?: string) {
    entries[at] = { state, url: url ?? entries[at].url };
    setLocation(entries[at].url);
  },
  /** Like the browser: moves later, then fires popstate. */
  go(delta: number) {
    pendingMoves++;
    setTimeout(() => {
      at = Math.max(0, Math.min(entries.length - 1, at + delta));
      setLocation(entries[at].url);
      for (const l of popListeners) l();
      pendingMoves--;
    }, 0);
  },
  back() {
    this.go(-1);
  },
  forward() {
    this.go(1);
  },
};

Object.assign(globalThis, {
  window: {
    location,
    history,
    addEventListener: (type: string, l: () => void) => type === "popstate" && popListeners.add(l),
    removeEventListener: (type: string, l: () => void) => type === "popstate" && popListeners.delete(l),
  },
});

const { goBack, goForward, navigate, setNavigationGuard, subscribeRoute } = await import("../src/hooks/use-route.ts");

/**
 * Waits until every queued history move has fired its popstate, including moves the guard
 * queues from inside a popstate (the undo, then `proceed`). A fixed delay raced these chained
 * timers when the machine was busy, so the test counts them instead.
 */
async function settle() {
  do await new Promise((r) => setTimeout(r, 0));
  while (pendingMoves > 0);
}
const openPath = () => new URLSearchParams(location.search).get("p") ?? "";

/** A guard that always asks, keeping the last `proceed`. */
function askingGuard() {
  const asked: (() => void)[] = [];
  const dispose = setNavigationGuard((proceed) => {
    asked.push(proceed);
    return false;
  });
  return { asked, dispose };
}

const unsubscribe = subscribeRoute(() => {});

test("without a guard navigate pushes an entry", () => {
  navigate("a.md");
  navigate("b.md");
  assert.equal(openPath(), "b.md");
  assert.equal(entries.length, 3);
});

test("a guard that declines blocks navigate until proceed is called", () => {
  const { asked, dispose } = askingGuard();
  navigate("c.md");
  assert.equal(openPath(), "b.md");
  assert.equal(asked.length, 1);
  asked[0]();
  assert.equal(openPath(), "c.md");
  assert.equal(asked.length, 1, "proceed navigates without asking again");
  dispose();
});

test("a guard that allows lets navigate through", () => {
  let calls = 0;
  const dispose = setNavigationGuard(() => (calls++, true));
  navigate("d.md");
  assert.equal(openPath(), "d.md");
  assert.equal(calls, 1);
  dispose();
});

test("staying on the same file (hash only) and force skip the guard", () => {
  const { asked, dispose } = askingGuard();
  navigate("d.md", { hash: "intro" });
  assert.equal(location.hash, "#intro");
  navigate("e.md", { force: true });
  assert.equal(openPath(), "e.md");
  assert.equal(asked.length, 0);
  dispose();
});

test("a stale disposer does not remove a newer guard", () => {
  const first = setNavigationGuard(() => true);
  const { asked, dispose } = askingGuard();
  first();
  navigate("f.md");
  assert.equal(asked.length, 1);
  assert.equal(openPath(), "e.md");
  dispose();
  navigate("f.md");
  assert.equal(openPath(), "f.md");
});

test("Back is undone while the prompt is open, then goes back on proceed", async () => {
  navigate("g.md");
  const { asked, dispose } = askingGuard();
  goBack();
  await settle();
  assert.equal(asked.length, 1);
  assert.equal(openPath(), "g.md", "the current file is put back");
  asked[0]();
  await settle();
  assert.equal(openPath(), "f.md");
  assert.equal(asked.length, 1);
  dispose();
});

test("Forward is undone while the prompt is open, then goes forward on proceed", async () => {
  // f.md is current with the put-back g.md ahead of it.
  assert.equal(openPath(), "f.md");
  const { asked, dispose } = askingGuard();
  goForward();
  await settle();
  assert.equal(asked.length, 1);
  assert.equal(openPath(), "f.md", "stepped back to the current file");
  asked[0]();
  await settle();
  assert.equal(openPath(), "g.md");
  assert.equal(asked.length, 1);
  dispose();
});

test("Back with no guard just goes back", async () => {
  goBack();
  await settle();
  assert.equal(openPath(), "f.md");
  unsubscribe();
  assert.equal(popListeners.size, 0);
});
