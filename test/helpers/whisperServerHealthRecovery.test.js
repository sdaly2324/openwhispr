const test = require("node:test");
const assert = require("node:assert/strict");

const WhisperServerManager = require("../../src/helpers/whisperServer");

// On a machine that is paging hard (MANCAVE, 2026-12-14: commit at 97%), a healthy
// whisper-server can miss a 2 s health check. One miss used to clear `ready` for good,
// so the next dictation killed the server and cold-started a new one - which then could
// not load within the startup timeout on the starved box, and the dictation was lost.
// Now: it takes several misses in a row to clear `ready`, and a good check restores it.

const INTERVAL_MS = 5000;

function managerWithHealth(t, results) {
  t.mock.timers.enable({ apis: ["setInterval"] });
  const manager = new WhisperServerManager();
  manager.process = { pid: 4242, exitCode: null, killed: false };
  manager.ready = true;
  const queue = [...results];
  manager.checkHealth = async () => queue.shift() ?? true;
  t.after(() => manager.stopHealthCheck());
  manager.startHealthCheck();
  return manager;
}

async function tickChecks(t, n) {
  for (let i = 0; i < n; i++) {
    t.mock.timers.tick(INTERVAL_MS);
    await new Promise((resolve) => setImmediate(resolve));
  }
}

test("one missed health check keeps a live server ready", async (t) => {
  const manager = managerWithHealth(t, [false]);
  await tickChecks(t, 1);
  assert.equal(manager.ready, true);
});

test("two misses in a row still keep it ready", async (t) => {
  const manager = managerWithHealth(t, [false, false]);
  await tickChecks(t, 2);
  assert.equal(manager.ready, true);
});

test("three misses in a row mark it not ready", async (t) => {
  const manager = managerWithHealth(t, [false, false, false]);
  await tickChecks(t, 3);
  assert.equal(manager.ready, false);
});

test("a good check after the misses makes it ready again", async (t) => {
  const manager = managerWithHealth(t, [false, false, false, true]);
  await tickChecks(t, 4);
  assert.equal(manager.ready, true);
});

test("a good check between misses resets the count", async (t) => {
  const manager = managerWithHealth(t, [false, false, true, false, false]);
  await tickChecks(t, 5);
  assert.equal(manager.ready, true);
});

test("a good check never makes a server ready that has no process", async (t) => {
  const manager = managerWithHealth(t, [false, false, false]);
  await tickChecks(t, 3);
  manager.process = null;
  manager.isRemote = true; // keeps the interval alive without a process
  await tickChecks(t, 1);
  assert.equal(manager.ready, true, "a remote server that answers is ready");
  manager.isRemote = false;
  manager.ready = false;
  await tickChecks(t, 1);
  assert.equal(manager.ready, false);
});

test("local cold starts get 90 s before they are declared failed", () => {
  assert.equal(WhisperServerManager.STARTUP_TIMEOUT_MS, 90000);
});
