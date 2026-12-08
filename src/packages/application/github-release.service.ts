import { Service } from "@xtaskjs/core";

export const FRAMEWORK_RELEASES_URL = "https://github.com/xtaskjs/xtask/releases";
const latestReleaseApi = "https://api.github.com/repos/xtaskjs/xtask/releases/latest";
const globalReleaseTag = /^release\/v((?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*))$/;
const freshFor = 15 * 60_000;
const retryAfter = 60_000;

export function createLatestReleaseReader(request: typeof fetch = fetch, now = Date.now) {
  let version: string | null = null;
  let nextCheck = 0;
  let refresh: Promise<string | null> | undefined;

  const fetchLatest = async (): Promise<string | null> => {
    try {
      const response = await request(latestReleaseApi, {
        headers: {
          Accept: "application/vnd.github+json",
          "User-Agent": "xtaskjs.io",
        },
        redirect: "error",
        signal: AbortSignal.timeout(1_800),
      });
      if (!response.ok) throw new Error("GitHub release lookup failed");
      const data = await response.json() as { tag_name?: unknown; draft?: unknown; prerelease?: unknown } | null;
      const match = typeof data?.tag_name === "string" ? globalReleaseTag.exec(data.tag_name) : null;
      if (!match || data?.draft !== false || data.prerelease !== false) {
        throw new Error("No stable xTaskJS global release");
      }

      version = match[1];
      nextCheck = now() + freshFor;
    } catch {
      // Keep the last confirmed release; on a cold failure the link still works.
      nextCheck = now() + retryAfter;
    }
    return version;
  };

  return (waitForInitialRelease = true): Promise<string | null> => {
    if (now() >= nextCheck && !refresh) {
      refresh = fetchLatest().finally(() => { refresh = undefined; });
    }
    return version !== null || !waitForInitialRelease
      ? Promise.resolve(version)
      : refresh ?? Promise.resolve(null);
  };
}

export const readLatestFrameworkVersion = createLatestReleaseReader();

@Service()
export class GitHubReleaseService {
  latestVersion(): Promise<string | null> {
    return readLatestFrameworkVersion();
  }
}
