// The desktop <-> web page contract (src/lib/desktop/contract.ts): the desktop copy must be the
// same file, and the page's listeners must use it. desktop/test/contract.test.js checks its build.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { APP_COMMAND_EVENT, isAppCommand } from "../src/lib/keys/app-keys.ts";
import * as contract from "../src/lib/desktop/contract.ts";
import { FIND_EVENT } from "../src/lib/find/registry.ts";

const read = (rel: string) => readFileSync(new URL(rel, import.meta.url), "utf8");

test("FR-DESK-NAV-02: web/src/lib/desktop/contract.ts is byte-identical to desktop/src/shared/contract.ts", () => {
  assert.equal(read("../src/lib/desktop/contract.ts"), read("../../desktop/src/shared/contract.ts"));
});

test("FR-DESK-NAV-02: the page listens on the contract's events and accepts exactly its commands", () => {
  assert.equal(APP_COMMAND_EVENT, contract.COMMAND_EVENT);
  assert.equal(FIND_EVENT, contract.FIND_EVENT);
  for (const c of contract.COMMANDS) assert.ok(isAppCommand(c), c);
});
