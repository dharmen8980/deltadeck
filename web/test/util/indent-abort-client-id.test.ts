import assert from "node:assert/strict";
import test from "node:test";
import { abortError, throwIfAborted } from "../../src/lib/util/abort.ts";
import { newClientId } from "../../src/lib/util/client-id.ts";
import { indentWidth, TAB_COLUMN_WIDTH, TAB_INDENT_WIDTH } from "../../src/lib/util/indent.ts";

test("indentWidth: spaces count 1, a tab counts 4, up to the first other character", () => {
  assert.equal(TAB_INDENT_WIDTH, 4);
  assert.equal(TAB_COLUMN_WIDTH, 8);
  assert.equal(indentWidth(""), 0);
  assert.equal(indentWidth("x  "), 0);
  assert.equal(indentWidth("   x"), 3);
  assert.equal(indentWidth("\t x"), 5);
  assert.equal(indentWidth("\t\t"), 8);
});

test("abortError / throwIfAborted", () => {
  assert.equal(abortError().name, "AbortError");
  throwIfAborted(undefined);
  const c = new AbortController();
  throwIfAborted(c.signal);
  c.abort();
  assert.throws(() => throwIfAborted(c.signal), { name: "AbortError" });
});

test("newClientId: unique, within the server's 64 characters", () => {
  const a = newClientId();
  const b = newClientId();
  assert.notEqual(a, b);
  assert.ok(a.length > 0 && a.length <= 64);
});
