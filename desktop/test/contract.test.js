// The desktop <-> web page contract (src/shared/contract.ts): the web copy must be the same file,
// and the compiled build must export what the web page listens for. Node >= 23.6 loads the web
// copy (TypeScript) directly. Run: npm test.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const DESKTOP_COPY = path.join(__dirname, "..", "src", "shared", "contract.ts");
const WEB_COPY = path.join(__dirname, "..", "..", "web", "src", "lib", "desktop", "contract.ts");

test("FR-DESK-NAV-02: web/src/lib/desktop/contract.ts is byte-identical to src/shared/contract.ts", () => {
  assert.equal(fs.readFileSync(WEB_COPY, "utf8"), fs.readFileSync(DESKTOP_COPY, "utf8"));
});

test("FR-DESK-NAV-02: the built desktop exports the names and lists the web copy declares", async () => {
  const web = await import(pathToFileURL(WEB_COPY).href);
  const built = require("../dist/shared/contract");
  const names = ["PICK_EVENT", "FIND_EVENT", "COMMAND_EVENT", "FIND_ACTIONS", "COMMANDS"];
  assert.deepEqual(Object.keys(web).sort(), [...names].sort());
  for (const name of names) assert.deepEqual(built[name], web[name], name);
  for (const name of ["PICK_EVENT", "FIND_EVENT", "COMMAND_EVENT"]) assert.match(web[name], /^deltadeck:/, name);
});
