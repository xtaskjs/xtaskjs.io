import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import test from "node:test";

const frameworkRequire = createRequire(require.resolve("@xtaskjs/socket-io"));
const socketIoRequire = createRequire(frameworkRequire.resolve("socket.io"));

function resolvedVersion(resolveFrom: NodeRequire, dependency: string): string {
  let directory = dirname(resolveFrom.resolve(dependency));
  while (true) {
    const manifest = join(directory, "package.json");
    if (existsSync(manifest)) {
      const pkg = JSON.parse(readFileSync(manifest, "utf8")) as { name?: string; version?: string };
      if (pkg.name === dependency && pkg.version) return pkg.version;
    }

    const parent = dirname(directory);
    if (parent === directory) throw new Error(`Missing manifest for ${dependency}`);
    directory = parent;
  }
}

function assertMinimumVersion(
  resolveFrom: NodeRequire,
  dependency: string,
  minimum: string,
  path: string,
): void {
  const version = resolvedVersion(resolveFrom, dependency);
  assert.match(version, /^\d+\.\d+\.\d+$/, `${path} should resolve a stable version`);
  const actual = version.split(".").map(Number);
  const expected = minimum.split(".").map(Number);
  const firstDifference = actual.findIndex((part, index) => part !== expected[index]);
  assert.ok(
    firstDifference < 0 || actual[firstDifference] > expected[firstDifference],
    `${path} resolved ${version}, expected at least ${minimum}`,
  );
}

test("the Socket.IO runtime resolves patched dependencies through both ws paths", () => {
  const engineRequire = createRequire(socketIoRequire.resolve("engine.io"));
  const adapterRequire = createRequire(socketIoRequire.resolve("socket.io-adapter"));

  assertMinimumVersion(socketIoRequire, "engine.io", "6.6.13", "socket.io -> engine.io");
  assertMinimumVersion(socketIoRequire, "socket.io-parser", "4.2.7", "socket.io -> socket.io-parser");
  assertMinimumVersion(engineRequire, "ws", "8.23.0", "engine.io -> ws");
  assertMinimumVersion(adapterRequire, "ws", "8.23.0", "socket.io-adapter -> ws");
});
