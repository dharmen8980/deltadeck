// The native "Leave this page?" prompt for the page's beforeunload (app/unload-prompt.ts), with a fake
// `electron` dialog. Electron unloads when the handler calls preventDefault(). Run: npm test.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { installFakeElectron, emitter, event } = require("../helpers/fake-electron");

const fake = installFakeElectron();
const { promptBeforeUnload } = require("../../dist/app/unload-prompt");

test("FR-DESK-WIN-06: Leave unloads, Stay keeps the page; a confirmed restart skips the prompt", () => {
  let skip = false;
  const win = { webContents: emitter() };
  promptBeforeUnload(win, () => skip);
  const unload = () => {
    const e = event();
    win.webContents.emit("will-prevent-unload", e);
    return e.prevented;
  };
  fake.dialog.answers.push(0, 1);
  assert.equal(unload(), true); // Leave
  assert.equal(unload(), false); // Stay
  assert.equal(fake.dialog.shown.length, 2);
  const { win: owner, opts } = fake.dialog.shown[0];
  assert.equal(owner, win);
  assert.equal(opts.message, "Leave this page?");
  assert.deepEqual(opts.buttons, ["Leave", "Stay"]);
  assert.equal(opts.defaultId, 1); // Stay is the default
  assert.equal(opts.cancelId, 1); // and what Esc picks
  skip = true;
  assert.equal(unload(), true);
  assert.equal(fake.dialog.shown.length, 2); // no prompt
});
