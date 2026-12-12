// Fork patch (sdaly2324): fork builds are versioned "<upstream>-sean.<n>" (1.12.6-sean.1). The app's
// own version checks accept only canonical X.Y.Z, and withPolicyRequestHeaders THROWS on anything
// else, so every signed-in cloud policy request would fail. Both version helpers read a trailing
// -sean.N as its upstream base; other pre-release suffixes stay non-canonical, as upstream intends.
const test = require("node:test");
const assert = require("node:assert/strict");

const cjs = require("../../src/helpers/appVersion");
const { withPolicyRequestHeaders } = require("../../src/helpers/policyRequestHeaders");
const loadTs = () => import("../../src/utils/version.ts");

const helpers = async () => [
  ["helpers/appVersion.js", cjs],
  ["utils/version.ts", await loadTs()],
];

test("a -sean.N fork version is canonical, read as its upstream base", async () => {
  for (const [name, { isCanonicalAppVersion, compareAppVersions }] of await helpers()) {
    assert.equal(isCanonicalAppVersion("1.12.6-sean.1"), true, name);
    assert.equal(compareAppVersions("1.12.6-sean.1", "1.12.6"), 0, name);
    assert.ok(compareAppVersions("1.12.6-sean.3", "1.12.7") < 0, name);
    assert.ok(compareAppVersions("1.12.6-sean.1", "1.12.5") > 0, name);
  }
});

test("other suffixes stay non-canonical (upstream's rule)", async () => {
  for (const [name, { isCanonicalAppVersion }] of await helpers()) {
    for (const version of ["1.8.1-beta.1", "1.12.6-sean", "1.12.6-sean.x", "1.12.6-seanx.1"]) {
      assert.equal(isCanonicalAppVersion(version), false, `${name} ${version}`);
    }
  }
});

test("upstreamAppVersion drops only the fork suffix", async () => {
  for (const [name, { upstreamAppVersion }] of await helpers()) {
    assert.equal(upstreamAppVersion("1.12.6-sean.2"), "1.12.6", name);
    assert.equal(upstreamAppVersion("1.12.6"), "1.12.6", name);
    assert.equal(upstreamAppVersion("1.8.1-beta.1"), "1.8.1-beta.1", name);
  }
});

test("policy requests send OpenWhispr's servers the upstream version, not the fork's", () => {
  const headers = withPolicyRequestHeaders({}, "1.12.6-sean.1");

  assert.equal(headers["x-openwhispr-version"], "1.12.6");
});
