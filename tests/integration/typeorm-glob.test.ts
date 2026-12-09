import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm, writeFile } from "fs/promises";
import os from "os";
import path from "path";
import { AdvancedConsoleLogger } from "typeorm";
import { importClassesFromDirectories, importJsonsFromDirectories } from "typeorm/util/DirectoryExportedClassesLoader";

test("TypeORM loads classes and JSON files from glob patterns", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "typeorm-glob-"));

  try {
    const nested = path.join(directory, "nested");
    await mkdir(nested);
    await writeFile(path.join(nested, "entity.cjs"), "exports.ExampleEntity = class ExampleEntity {};");
    await writeFile(path.join(nested, "ignored.d.ts"), "export declare class IgnoredEntity {}");
    await writeFile(path.join(nested, "data.json"), JSON.stringify({ name: "example" }));

    const classes = await importClassesFromDirectories(
      new AdvancedConsoleLogger(),
      [path.join(directory, "**/*.{cjs,ts}")]
    );
    assert.deepEqual(classes.map((entity) => entity.name), ["ExampleEntity"]);
    assert.deepEqual(importJsonsFromDirectories([path.join(directory, "**/*.json")]), [{ name: "example" }]);
    assert.deepEqual(await importClassesFromDirectories(new AdvancedConsoleLogger(), [path.join(directory, "**/*.missing")]), []);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
