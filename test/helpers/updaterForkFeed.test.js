// Fork patch (sdaly2324): the app updates only from the fork's GitHub releases, so an
// official OpenWhispr release can never replace the patched build.
const test = require("node:test");
const { afterEach } = require("node:test");
const assert = require("node:assert/strict");
const Module = require("node:module");

process.env.NODE_ENV = "test";

const updaterModulePath = require.resolve("../../src/updater.js");
const originalLoad = Module._load;

afterEach(() => {
  Module._load = originalLoad;
});

function feedUrlsSetBy(t) {
  t.mock.method(console, "log", () => {});
  const feeds = [];
  const autoUpdater = {
    setFeedURL(feed) {
      feeds.push(feed);
    },
    on() {},
    removeListener() {},
    checkForUpdates: () => Promise.resolve({ isUpdateAvailable: false }),
  };
  delete require.cache[updaterModulePath];
  Module._load = function loadWithMocks(request, parent, isMain) {
    if (request === "electron-updater") return { autoUpdater };
    if (request === "electron") {
      const emitter = { on() {}, removeListener() {} };
      return { autoUpdater: emitter, app: emitter };
    }
    if (request === "child_process") return { execSync: () => "0" };
    return originalLoad.call(this, request, parent, isMain);
  };
  const UpdateManager = require(updaterModulePath);
  new UpdateManager();
  feeds.autoUpdater = autoUpdater;
  return feeds;
}

// Fork versions are "<upstream>-sean.<n>" (1.12.6-sean.1). semver calls that a pre-release, which
// electron-updater skips unless allowPrerelease is on; with it on and the installed version on the
// "sean" channel, only -sean.* tags are considered (GitHubProvider), so a plain upstream-style tag on
// the fork is never offered.
test("pre-releases are allowed, so -sean.N fork versions are offered", (t) => {
  const { autoUpdater } = feedUrlsSetBy(t);

  assert.equal(autoUpdater.allowPrerelease, true);
});

test("the app's version is an upstream version plus -sean.N", () => {
  const { version } = require("../../package.json");

  assert.match(version, /^\d+\.\d+\.\d+-sean\.\d+$/);
});

test("the update feed is the fork's GitHub releases, never upstream's", (t) => {
  const feeds = feedUrlsSetBy(t);

  assert.equal(feeds.length, 1);
  assert.deepEqual(feeds[0], {
    provider: "github",
    owner: "sdaly2324",
    repo: "openwhispr",
    private: false,
  });
});

test("the packaged build's publish target is the fork too", () => {
  const unsigned = require("../../electron-builder.unsigned-win.json");

  assert.equal(unsigned.publish.owner, "sdaly2324");
  assert.equal(unsigned.publish.repo, "openwhispr");
});
