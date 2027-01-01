import { test } from "node:test";
import assert from "node:assert/strict";

import { editWrapKey, STORAGE_KEYS } from "../../src/lib/constants/storage-keys.ts";
import { createPref, readChoice, readItem, writeItem } from "../../src/lib/prefs/prefs.ts";

const g = globalThis as { window?: unknown };

function withWindow(storage: unknown, fn: () => void) {
  const prev = g.window;
  g.window = { localStorage: storage };
  try {
    fn();
  } finally {
    g.window = prev;
  }
}

test("prefs: blocked storage reads as the default and still applies for the session", () => {
  const blocked = new Proxy({}, { get: () => () => { throw new DOMException("denied", "SecurityError"); } });
  withWindow(blocked, () => {
    assert.equal(readItem("k"), null);
    writeItem("k", "v"); // does not throw
    const p = createPref("viewer.sort", (raw) => (raw === "mtime" ? "mtime" : "name"), (v) => v);
    assert.equal(p.get(), "name");
    let calls = 0;
    const off = p.subscribe(() => calls++);
    p.set("mtime");
    assert.equal(p.get(), "mtime");
    assert.equal(calls, 1);
    off();
  });
});

test("prefs: saved under the key; null removes it; read once", () => {
  const m = new Map<string, string>([["ldv.pdf-options", '{"paper":"letter"}']]);
  const storage = {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
  };
  withWindow(storage, () => {
    let parses = 0;
    const p = createPref<string | null>("ldv.pdf-options", (raw) => (parses++, raw), (v) => v);
    assert.equal(p.get(), '{"paper":"letter"}');
    p.get();
    assert.equal(parses, 1);
    p.set("x");
    assert.equal(m.get("ldv.pdf-options"), "x");
    p.set(null);
    assert.equal(m.has("ldv.pdf-options"), false);
  });
});

test("readChoice: the saved value when allowed, else the fallback", () => {
  const m = new Map<string, string>([["viewer.editMode", "preview"], ["viewer.editWrap.doc", "sideways"]]);
  withWindow({ getItem: (k: string) => m.get(k) ?? null }, () => {
    const modes = ["editor", "split", "preview"] as const;
    assert.equal(readChoice("viewer.editMode", modes, "split"), "preview");
    assert.equal(readChoice("viewer.editWrap.doc", ["on", "off"] as const, "on"), "on");
    assert.equal(readChoice("missing", modes, "editor"), "editor");
  });
});

test("storage keys keep their saved values", () => {
  assert.equal(STORAGE_KEYS.editMode, "viewer.editMode");
  assert.equal(STORAGE_KEYS.pdfOptions, "ldv.pdf-options");
  assert.equal(editWrapKey("doc"), "viewer.editWrap.doc");
  assert.equal(editWrapKey("code"), "viewer.editWrap.code");
  assert.deepEqual(Object.values(STORAGE_KEYS), [
    "viewer.sort",
    "viewer.kinds",
    "viewer.changedOnly",
    "viewer.editMode",
    "viewer.codeTheme",
    "viewer.sidebarWidth",
    "viewer.tocWidth",
    "viewer.readingWidth",
    "ldv.pdf-options",
  ]);
});
