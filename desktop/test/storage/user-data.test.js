// The profile folder and the one-time move from the app's former name (storage/user-data.ts). Run: npm test.
const { test, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { userDataDir } = require("../../dist/storage/user-data");

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "deltadeck-userdata-"));
after(() => fs.rmSync(tmp, { recursive: true, force: true }));
let n = 0;
const appData = () => {
  const dir = path.join(tmp, String(++n));
  fs.mkdirSync(dir);
  return dir;
};

test("FR-DESK-LIFE-03: an absolute DELTADECK_USER_DATA_DIR wins; a relative one is ignored", () => {
  const a = appData();
  assert.equal(userDataDir(a, "/tmp/profile"), "/tmp/profile");
  assert.equal(userDataDir(a, "relative/profile"), path.join(a, "DeltaDeck"));
  assert.equal(userDataDir(a, ""), path.join(a, "DeltaDeck"));
});

test("FR-DESK-LIFE-04: the old Local Docs Viewer profile is moved once", () => {
  const a = appData();
  assert.equal(userDataDir(a), path.join(a, "DeltaDeck")); // fresh install: nothing to move
  fs.mkdirSync(path.join(a, "Local Docs Viewer", "data"), { recursive: true });
  fs.writeFileSync(path.join(a, "Local Docs Viewer", "settings.json"), '{"port":45678}');
  assert.equal(userDataDir(a), path.join(a, "DeltaDeck"));
  assert.equal(fs.readFileSync(path.join(a, "DeltaDeck", "settings.json"), "utf8"), '{"port":45678}');
  assert.ok(fs.existsSync(path.join(a, "DeltaDeck", "data")));
  assert.equal(fs.existsSync(path.join(a, "Local Docs Viewer")), false);
  // both exist: the new one is used, the old one is left alone
  fs.mkdirSync(path.join(a, "Local Docs Viewer"));
  assert.equal(userDataDir(a), path.join(a, "DeltaDeck"));
  assert.ok(fs.existsSync(path.join(a, "Local Docs Viewer")));
  // an override never moves anything
  const b = appData();
  fs.mkdirSync(path.join(b, "Local Docs Viewer"));
  assert.equal(userDataDir(b, "/tmp/profile"), "/tmp/profile");
  assert.ok(fs.existsSync(path.join(b, "Local Docs Viewer")));
});

test("FR-DESK-LIFE-04: if the move fails, the old folder stays in use", { skip: process.getuid?.() === 0 }, () => {
  const a = appData();
  fs.mkdirSync(path.join(a, "Local Docs Viewer"));
  fs.chmodSync(a, 0o500); // rename inside appData refused
  try {
    assert.equal(userDataDir(a), path.join(a, "Local Docs Viewer"));
  } finally {
    fs.chmodSync(a, 0o700);
  }
  assert.equal(fs.existsSync(path.join(a, "DeltaDeck")), false);
});
