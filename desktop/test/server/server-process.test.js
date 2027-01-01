// The server child (server/) under plain Node: a fake "packaged" server binary records the
// argv and env it was started with, prints the ready line and exits when stdin closes. Run: npm test.
const { test, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const net = require("node:net");
const os = require("node:os");
const path = require("node:path");
const { installFakeElectron } = require("../helpers/fake-electron");

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "deltadeck-server-process-"));
const userData = path.join(tmp, "userData");
installFakeElectron({ isPackaged: true, paths: { userData, home: tmp } });
process.resourcesPath = path.join(tmp, "resources");
const exeDir = path.join(process.resourcesPath, "server", "deltadeck-server");
fs.mkdirSync(exeDir, { recursive: true });
fs.writeFileSync(path.join(exeDir, "fake-server.js"), `
const fs = require("node:fs");
const argv = process.argv.slice(2);
fs.writeFileSync("seen.json", JSON.stringify({ argv, env: process.env }));
const mode = process.env.FAKE_SERVER_MODE;
if (mode === "exit-early") process.exit(3);
console.log("starting up");
console.log("DELTADECK_READY http://127.0.0.1:" + argv[argv.indexOf("--port") + 1] + "/");
if (mode === "die-later") setTimeout(() => process.exit(7), 50);
process.stdin.resume();
process.stdin.on("end", () => process.exit(0));
`);
fs.writeFileSync(path.join(exeDir, "deltadeck-server"),
  `#!/bin/sh\nexec ${JSON.stringify(process.execPath)} "$(dirname "$0")/fake-server.js" "$@"\n`, { mode: 0o755 });

const { ServerProcess } = require("../../dist/server/server-process");
const { freePort } = require("../../dist/server/free-port");
const { dataDir, logFile } = require("../../dist/storage/paths");

after(() => fs.rmSync(tmp, { recursive: true, force: true }));

const seen = () => JSON.parse(fs.readFileSync(path.join(exeDir, "seen.json"), "utf8"));
const options = (over = {}) => ({ port: 45001, allowEdit: true, bridgeUrl: "http://127.0.0.1:45999", bridgeToken: "t".repeat(64),
  onExit: () => assert.fail("unexpected exit"), ...over });

test("FR-DESK-SRV-03 / -04 / FR-DESK-SET-04: argv, read-only mode and a scrubbed env", async () => {
  const stray = {
    DELTADECK_ROOT: "/elsewhere", DELTADECK_PORT: "1", DELTADECK_DATA_DIR: "/tmp/x", DELTADECK_ALLOW_EDIT: "1",
    DELTADECK_LOCK_ROOT: "1", DOCS_VIEWER_ROOT: "/old", DOCS_VIEWER_PORT: "2", DOCS_VIEWER_DATA_DIR: "/tmp/y",
    DOCS_VIEWER_ALLOW_EDIT: "1", DOCS_VIEWER_LOCK_ROOT: "1", ELECTRON_RUN_AS_NODE: "1", NODE_OPTIONS: "--no-warnings",
    DELTADECK_BRIDGE_TOKEN: "stale", PYTHONUNBUFFERED: "0",
  };
  Object.assign(process.env, stray, { DELTADECK_GIT: "off" });
  try {
    for (const allowEdit of [false, true]) {
      const server = new ServerProcess();
      try {
        const url = await server.start(options({ allowEdit }));
        assert.equal(url, "http://127.0.0.1:45001/");
        const { argv, env } = seen();
        assert.deepEqual(argv, ["--desktop", "--port", "45001", "--ui-dir", path.join(process.resourcesPath, "web", "out"),
          "--data-dir", path.join(userData, "data"), ...(allowEdit ? [] : ["--read-only"])]);
        for (const k of Object.keys(stray).filter((k) => !["DELTADECK_BRIDGE_TOKEN", "PYTHONUNBUFFERED"].includes(k))) {
          assert.equal(env[k], undefined, k);
        }
        assert.equal(env.DELTADECK_DESKTOP, "1");
        assert.equal(env.DELTADECK_BRIDGE_URL, "http://127.0.0.1:45999");
        assert.equal(env.DELTADECK_BRIDGE_TOKEN, "t".repeat(64));
        assert.equal(env.PYTHONUNBUFFERED, "1");
        assert.equal(env.DELTADECK_GIT, "off"); // other settings still pass through
      } finally {
        await server.stop(); // ends the child through stdin, also when an assertion failed
      }
      assert.equal(server.child, null); // stopped: no child left
    }
  } finally {
    for (const k of [...Object.keys(stray), "DELTADECK_GIT"]) delete process.env[k];
  }
  assert.equal(fs.statSync(dataDir()).mode & 0o777, 0o700);
  const log = fs.readFileSync(logFile(), "utf8");
  assert.match(log, /--- .* starting: .*deltadeck-server --desktop --port 45001/);
  assert.match(log, /starting up\nDELTADECK_READY http:\/\/127\.0\.0\.1:45001\//);
  assert.match(log, /--- exited \(code 0, signal null\)/);
  assert.equal(fs.statSync(logFile()).mode & 0o777, 0o600);
});

test("FR-DESK-SRV-05 / -09: an exit during startup rejects; a later one is reported", async () => {
  process.env.FAKE_SERVER_MODE = "exit-early";
  try {
    await assert.rejects(new ServerProcess().start(options()), /exited during startup \(code 3\)/);
    process.env.FAKE_SERVER_MODE = "die-later";
    const server = new ServerProcess();
    try {
      const died = new Promise((resolve) => server.start(options({ onExit: (code, signal) => resolve({ code, signal }) })));
      assert.deepEqual(await died, { code: 7, signal: null });
      assert.equal(server.child, null); // stopped: no child left
    } finally {
      await server.stop();
    }
  } finally {
    delete process.env.FAKE_SERVER_MODE;
  }
});

test("FR-DESK-SRV-01: the saved port is reused when free, else another one", async () => {
  const free = await freePort(null);
  assert.ok(free > 0);
  assert.equal(await freePort(free), free);
  const busy = net.createServer();
  await new Promise((r) => busy.listen({ port: free, host: "127.0.0.1" }, r));
  try {
    const other = await freePort(free);
    assert.ok(other > 0 && other !== free);
  } finally {
    await new Promise((r) => busy.close(r));
  }
});
