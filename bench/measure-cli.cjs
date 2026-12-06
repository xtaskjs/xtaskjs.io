const assert = require("node:assert/strict");
const fs = require("node:fs");

const { chromium } = require(process.env.PLAYWRIGHT_DIR || "playwright-core");
const arguments_ = process.argv.slice(2);
const [ssr, pilot, astro, output = "cli-pilot-benchmark.json"] = arguments_;
assert.ok(ssr && pilot && astro, "Usage: node measure-cli.cjs SSR_URL PILOT_URL ASTRO_URL [OUTPUT_JSON]");
const variants = { ssr, pilot, astro };
const rounds = Number(process.env.CLI_BENCH_ROUNDS || 9);
assert.ok(Number.isInteger(rounds) && rounds >= 3);
const keys = Object.keys(variants);
const profile = {
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  locale: "es-ES",
  userAgent: "Mozilla/5.0 (Linux; Android 13; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/149.0.0.0 Mobile Safari/537.36",
  latencyMs: 150,
  downloadBytesPerSecond: 200000,
  uploadBytesPerSecond: 93750,
  cpuSlowdown: 4,
  postLoadWaitMs: 500,
};

async function visit(page, url) {
  const response = await page.goto(url, { waitUntil: "load" });
  assert.equal(response?.status(), 200);
  await page.waitForTimeout(profile.postLoadWaitMs);
  const values = await page.evaluate(() => {
    const nav = performance.getEntriesByType("navigation")[0];
    const scripts = performance.getEntriesByType("resource").filter((r) =>
      r.initiatorType === "script" || /\.m?js$/.test(new URL(r.name).pathname));
    return {
      ttfb: nav.responseStart, htmlBytes: nav.transferSize,
      lcp: window.cliPilotLcp,
      lcpElement: window.cliPilotLcpElement,
      jsBytes: scripts.reduce((sum, r) => sum + r.transferSize, 0),
      js: scripts.map((r) => ({ name: new URL(r.name).pathname, transfer: r.transferSize, encodedBody: r.encodedBodySize })),
    };
  });
  assert.ok(values.lcp > 0, "Missing LCP entry");
  assert.equal(await page.locator("html").getAttribute("lang"), "es");
  assert.match(await page.locator("main h1").textContent(), /Instala, ejecuta/);
  const content = await page.locator("main").evaluate((element) => {
    const clone = element.cloneNode(true);
    clone.querySelectorAll("noscript").forEach((node) => node.remove());
    return clone.textContent.replace(/\s+/g, " ").trim();
  });
  return { values, content: content };
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, headless: true });
  const result = { browser: browser.version(), profile, rounds, samples: [] };
  let referenceContent;
  try {
    for (let round = 0; round < rounds; round++) {
      for (let offset = 0; offset < keys.length; offset++) {
        const name = keys[(round + offset) % keys.length];
        const context = await browser.newContext({
          viewport: profile.viewport, isMobile: profile.isMobile, hasTouch: profile.hasTouch, userAgent: profile.userAgent,
          deviceScaleFactor: profile.deviceScaleFactor, locale: profile.locale, serviceWorkers: "block",
        });
        try {
          await context.addInitScript(() => {
            new PerformanceObserver((list) => {
              const last = list.getEntries().at(-1);
              if (last) {
                window.cliPilotLcp = last.startTime;
                window.cliPilotLcpElement = last.element?.tagName;
              }
            }).observe({ type: "largest-contentful-paint", buffered: true });
          });
          const page = await context.newPage();
          const cdp = await context.newCDPSession(page);
          await cdp.send("Network.enable");
          // Exclude the same third-party Google font requests without disabling browser cache.
          await cdp.send("Network.setBlockedURLs", { urls: ["*fonts.googleapis.com/*", "*fonts.gstatic.com/*"] });
          await cdp.send("Network.emulateNetworkConditions", {
            offline: false, latency: profile.latencyMs,
            downloadThroughput: profile.downloadBytesPerSecond, uploadThroughput: profile.uploadBytesPerSecond,
            connectionType: "cellular4g",
          });
          await cdp.send("Emulation.setCPUThrottlingRate", { rate: profile.cpuSlowdown });
          const cold = await visit(page, variants[name]);
          referenceContent ??= cold.content;
          assert.equal(cold.content, referenceContent);
          await page.goto("about:blank");
          const warm = await visit(page, variants[name]);
          result.samples.push({ round: round + 1, variant: name, cold: cold.values, warm: warm.values });
          console.log(round + 1, name, cold.values.ttfb, cold.values.lcp, cold.values.jsBytes, warm.values.ttfb, warm.values.lcp, warm.values.jsBytes);
          fs.writeFileSync(output, JSON.stringify(result, null, 2) + "\n");
        } finally { await context.close(); }
      }
    }
  } finally { await browser.close(); }
})().catch((error) => { console.error(error); process.exitCode = 1; });

