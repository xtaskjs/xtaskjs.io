const path = require("node:path");

// Core 1.1 ships its compiled prebuilder but does not export the subpath yet.
// Resolve it relative to the installed CommonJS entry, not a node_modules layout.
const coreDirectory = path.dirname(require.resolve("@xtaskjs/core"));
const { prebuildManifest } = require(path.join(coreDirectory, "cli-build", "prebuild.js"));

const projectRoot = path.resolve(process.env.APP_ROOT || process.cwd());
const scanRoots = process.env.APP_SRC ? [path.resolve(projectRoot, process.env.APP_SRC)] : undefined;

prebuildManifest({ projectRoot, scanRoots })
  .then(({ componentFiles }) => console.log("Generated xTaskJS manifest (" + componentFiles + " files)."))
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
