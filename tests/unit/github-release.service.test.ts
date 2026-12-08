import test from "node:test";
import assert from "node:assert/strict";
import { createLatestReleaseReader } from "../../src/packages/application/github-release.service";

const response = (tag_name: string, extra = {}) => Response.json({
  tag_name, draft: false, prerelease: false, ...extra,
});

test("global release reader shares an in-flight lookup and caches the result", async () => {
  let calls = 0;
  const read = createLatestReleaseReader(async (url, options) => {
    calls++;
    assert.equal(url, "https://api.github.com/repos/xtaskjs/xtask/releases/latest");
    assert.ok(options?.signal);
    return response("release/v1.0.0");
  });
  assert.deepEqual(await Promise.all([read(), read(), read()]), ["1.0.0", "1.0.0", "1.0.0"]);
  assert.equal(await read(), "1.0.0");
  assert.equal(calls, 1);
});

test("unavailable, non-global and pre-release responses do not invent a version", async () => {
  for (const result of [new Response("", { status: 429 }), response("v4.0.0"),
    response("release/v2.0.0", { prerelease: true }), response("release/v2.0.0", { draft: true })]) {
    const read = createLatestReleaseReader(async () => result);
    assert.equal(await read(), null);
  }
});

test("stale verified release survives a GitHub outage and recovers after retry delay", async () => {
  let time = 0;
  const replies = [response("release/v1.0.0"), new Response("", { status: 503 }), response("release/v1.1.0")];
  const read = createLatestReleaseReader(async () => replies.shift()!, () => time);
  assert.equal(await read(), "1.0.0");
  time += 15 * 60_000;
  assert.equal(await read(), "1.0.0");
  await new Promise<void>((done) => setImmediate(done));
  assert.equal(await read(), "1.0.0");
  assert.equal(replies.length, 1);
  time += 60_000;
  assert.equal(await read(), "1.0.0");
  await new Promise<void>((done) => setImmediate(done));
  assert.equal(await read(), "1.1.0");
});

test("the shared header can read the cache without waiting for a cold lookup", async () => {
  let complete!: (reply: Response) => void;
  let calls = 0;
  const read = createLatestReleaseReader(() => {
    calls++;
    return new Promise((resolve) => { complete = resolve; });
  });
  assert.equal(await read(false), null);
  const home = read();
  complete(response("release/v1.1.0"));
  assert.equal(await home, "1.1.0");
  assert.equal(await read(false), "1.1.0");
  assert.equal(calls, 1);
});
