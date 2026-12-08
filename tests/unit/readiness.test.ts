import test from "node:test";
import assert from "node:assert/strict";
import { createReadiness } from "../../src/app/readiness";

test("readiness waits for startup and returns false when a dependency fails", async () => {
  let calls = 0;
  let offline = false;
  const readiness = createReadiness([async () => {
    calls += 1;
    if (offline) throw new Error("offline");
  }], 1_000, 0);

  assert.equal(await readiness.check(), false);
  assert.equal(calls, 0);
  readiness.markStarted();
  assert.equal(await readiness.check(), true);
  offline = true;
  assert.equal(await readiness.check(), false);
  offline = false;
  assert.equal(await readiness.check(), true);
});

test("readiness times out and does not enqueue repeated probes behind a stuck one", async () => {
  let finish: () => void = () => {};
  let calls = 0;
  const stalled = new Promise<void>((resolve) => { finish = resolve; });
  const readiness = createReadiness([async () => {
    calls += 1;
    if (calls === 1) await stalled;
  }], 20, 0);
  readiness.markStarted();

  assert.deepEqual(await Promise.all([readiness.check(), readiness.check()]), [false, false]);
  assert.equal(await readiness.check(), false);
  assert.equal(calls, 1);
  finish();
  await new Promise<void>((resolve) => setImmediate(resolve));
  assert.equal(await readiness.check(), true);
  assert.equal(calls, 2);
});

test("repeated requests share the latest readiness result briefly", async () => {
  let calls = 0;
  const readiness = createReadiness([async () => { calls += 1; }]);
  readiness.markStarted();

  assert.equal(await readiness.check(), true);
  assert.equal(await readiness.check(), true);
  assert.equal(calls, 1);
});
