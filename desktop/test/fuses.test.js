// The Electron fuses afterPack flips in every packaged build (scripts/after-pack.js). Run: npm test.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { FuseV1Options, FuseVersion } = require("@electron/fuses");
const { FUSES } = require("../scripts/after-pack");

test("FR-DESK-SEC-12: no run-as-node, NODE_OPTIONS or inspect; asar integrity and asar-only loading", () => {
  assert.equal(FUSES.version, FuseVersion.V1);
  assert.equal(FUSES[FuseV1Options.RunAsNode], false);
  assert.equal(FUSES[FuseV1Options.EnableNodeOptionsEnvironmentVariable], false);
  assert.equal(FUSES[FuseV1Options.EnableNodeCliInspectArguments], false);
  assert.equal(FUSES[FuseV1Options.EnableEmbeddedAsarIntegrityValidation], true);
  assert.equal(FUSES[FuseV1Options.OnlyLoadAppFromAsar], true);
  assert.equal(FUSES[FuseV1Options.GrantFileProtocolExtraPrivileges], false);
  // every fuse that weakens the app is set explicitly (none left at Electron's default)
  for (const opt of [FuseV1Options.RunAsNode, FuseV1Options.EnableNodeOptionsEnvironmentVariable,
    FuseV1Options.EnableNodeCliInspectArguments, FuseV1Options.GrantFileProtocolExtraPrivileges]) {
    assert.ok(opt in FUSES, String(opt));
  }
});
