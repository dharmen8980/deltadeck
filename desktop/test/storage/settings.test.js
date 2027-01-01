// settings.json in userData (storage/settings.ts) under plain Node with a fake `electron`. Run: npm test.
const { test, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { installFakeElectron } = require("../helpers/fake-electron");

const userData = fs.mkdtempSync(path.join(os.tmpdir(), "deltadeck-settings-"));
installFakeElectron({ paths: { userData } });
const { loadSettings, saveSettings } = require("../../dist/storage/settings");

after(() => fs.rmSync(userData, { recursive: true, force: true }));
const file = path.join(userData, "settings.json");
const write = (text) => fs.writeFileSync(file, text);

test("FR-DESK-SET-02: defaults, allowEdit off only when explicitly false, ports 1024-65535", () => {
  assert.deepEqual(loadSettings(), { allowEdit: true, port: null }); // no file
  for (const [text, want] of [
    ['{"allowEdit": false, "port": 45678}', { allowEdit: false, port: 45678 }],
    ['{"allowEdit": "false", "port": 1024}', { allowEdit: true, port: 1024 }],
    ['{"allowEdit": 0, "port": 65535}', { allowEdit: true, port: 65535 }],
    ['{"port": 80}', { allowEdit: true, port: null }],
    ['{"port": 65536}', { allowEdit: true, port: null }],
    ['{"port": 4567.5}', { allowEdit: true, port: null }],
    ['{"port": "45678"}', { allowEdit: true, port: null }],
    ["null", { allowEdit: true, port: null }],
  ]) {
    write(text);
    assert.deepEqual(loadSettings(), want, text);
  }
});

test("FR-DESK-SET-03: written atomically with mode 0600; corrupt files read as defaults", () => {
  saveSettings({ allowEdit: false, port: 45678 });
  assert.deepEqual(loadSettings(), { allowEdit: false, port: 45678 });
  assert.equal(fs.statSync(file).mode & 0o777, 0o600);
  assert.deepEqual(fs.readdirSync(userData), ["settings.json"]); // no temp file left behind
  write('{"allowEdit": false,');
  assert.deepEqual(loadSettings(), { allowEdit: true, port: null });
  // an unwritable target is logged, not thrown, and the old file stays
  saveSettings({ allowEdit: false, port: 45678 });
  const origError = console.error, errors = [];
  console.error = (...a) => errors.push(a.join(" "));
  try {
    fs.chmodSync(userData, 0o500);
    saveSettings({ allowEdit: true, port: 2000 });
  } finally {
    fs.chmodSync(userData, 0o700);
    console.error = origError;
  }
  assert.ok(process.getuid?.() === 0 || errors.some((e) => e.startsWith(`could not write ${file}`)));
  if (process.getuid?.() !== 0) assert.deepEqual(loadSettings(), { allowEdit: false, port: 45678 });
});
