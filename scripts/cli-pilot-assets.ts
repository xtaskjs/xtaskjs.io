import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

export const CLI_PILOT_ASSET_DIR = "assets";
const VERSIONED_ASSET = /^(?:styles\.[a-f0-9]{64}\.css|(?:nav|cli-island-loader|cli-copy-install)\.[a-f0-9]{64}\.js|logo\.[a-f0-9]{64}\.svg)$/;

export function resolveCliPilotOutput(island = false): string {
  return path.resolve("dist", island ? "cli-pilot-island" : "cli-pilot");
}

export function isVersionedCliAsset(output: string, filePath: string): boolean {
  return path.dirname(filePath) === path.resolve(output, CLI_PILOT_ASSET_DIR)
    && VERSIONED_ASSET.test(path.basename(filePath));
}

async function fingerprint(output: string, source: string, file: string): Promise<string> {
  const directory = path.join(output, CLI_PILOT_ASSET_DIR);
  await mkdir(directory, { recursive: true });
  const bytes = await readFile(path.join(source, file));
  const hash = createHash("sha256").update(bytes).digest("hex");
  const { name, ext } = path.parse(file);
  const versioned = `${name}.${hash}${ext}`;
  const destination = path.join(directory, versioned);
  try {
    await writeFile(destination, bytes, { flag: "wx" });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST"
      || !bytes.equals(await readFile(destination))) {
      throw error;
    }
  }
  return `/${CLI_PILOT_ASSET_DIR}/${versioned}`;
}

export async function buildCliPilotAssets(output: string, source = path.resolve("public")) {
  return {
    style: await fingerprint(output, source, "styles.css"),
    script: await fingerprint(output, source, "nav.js"),
    logo: await fingerprint(output, source, "logo.svg"),
  };
}

export async function buildCliPilotIslandAssets(output: string) {
  const source = path.resolve("scripts", "cli-pilot-browser");
  return {
    loader: await fingerprint(output, source, "cli-island-loader.js"),
    module: await fingerprint(output, source, "cli-copy-install.js"),
  };
}
