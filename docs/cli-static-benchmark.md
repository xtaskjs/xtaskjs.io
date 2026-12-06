# Mobile benchmark: CLI documentation (#7)

Measured on 2026-12-06 against `xtaskjs.io` commit `3234344`. Figures are medians, with LCP min–max in parentheses, across nine cold/warm pairs per variant. [Raw measurements](./cli-static-benchmark.samples.json).

| Variant | Cache | Mobile LCP (ms) | TTFB (ms) | Initial JS transferred (B) |
| --- | --- | ---: | ---: | ---: |
| Current xTaskJS SSR | Cold | 720 (696–828) | 151.3 | 8,152 |
| CLI static pilot | Cold | 724 (688–784) | 151.4 | 8,152 |
| Astro static reference | Cold | 704 (684–756) | 151.3 | 8,152 |
| Current xTaskJS SSR | Warm | 244 (128–268) | 0.7 | 300 |
| CLI static pilot | Warm | 300 (276–376) | 150.9 | 0 |
| Astro static reference | Warm | 272 (256–312) | 151.1 | 0 |

## Interpretation

- **Cold:** the three ranges overlap and the median LCP spread is 20 ms. This run does not show a clear cold-load advantage for either static renderer.
- **Warm:** the static assets travel zero bytes. The current SSR document is fresh in the browser's private cache (`max-age=300`), while both static documents revalidate and pay one modeled round trip. The median 300 B on the SSR script represents revalidation overhead in Resource Timing, not a redownload of the JavaScript body.
- **JS parity:** all three intentionally load the same `nav.js`: 7,852 B uncompressed body, plus the 300 B Resource Timing allowance on a full response. The Astro build adds no browser runtime to this reference. This comparison does not assume that Astro apps in general load no JavaScript.
- **Recommendation:** do not extract a framework package on this performance evidence alone. Keep the optional static pilot and compare HTML cache policies separately before choosing a production strategy.

## Method and limits

- Chromium 159.0.8154.6 in WSL with Playwright 1.65.2. Mobile viewport 390×844, DPR 2, 4× CPU slowdown, 150 ms latency, 1.6 Mbit/s down and 0.75 Mbit/s up. Google Fonts requests were blocked identically for all variants to remove an external variable; HTTP loopback without CDN, TLS or HTTP compression.
- Actual local `/documentation/cli` SSR with Node 22.22.2, PostgreSQL and Redis. Fresh browser context for each cold visit; second navigation after visiting a blank page in the same context for warm. No hard reload or back/forward cache. Server processes and the SSR data cache were primed. Tests were sequential with rotating variant order, all signed out, Spanish, and without the locale redirect in the timed path.
- Astro 7.4.14 was built on Node 24.23.0. Astro renders the same public HTML content and uses the same CSS, script and logo as the static pilot; both use the same local static host and cache policy. The runner asserts equality of the main text across all three except for the pilot's no-script language switch. This is a comparable static delivery reference, not a separate Astro redesign.
- LCP is the last observed Largest Contentful Paint entry, collected through load plus 500 ms without interaction. TTFB is Navigation Timing `responseStart`; it can be near zero on a browser cache hit. JS transfer is the sum of initial script `transferSize` (includes estimated header overhead, excludes inline JS). These are lab figures, not real-user or deployed-site measurements.

## Run again

Use a shell with Node 22.22.2, Corepack, npm, Docker and Chromium system
dependencies. From the website repository, run the benchmark on an archive
rather than the working directory so it cannot load local credentials:

```bash
repo="$PWD"
work="$(mktemp -d)"
mkdir -p "$work/site" "$work/runtime" "$work/astro" "$work/browser"
git archive 3234344 | tar -xf - -C "$work/site"
cp -R "$repo/bench" "$work/site/bench"

npm install --prefix "$work/runtime" node@24.23.0
PATH="$work/runtime/node_modules/.bin:$PATH" npm install --prefix "$work/astro" astro@7.4.14
npm install --prefix "$work/browser" playwright-core@1.65.2
node "$work/browser/node_modules/playwright-core/cli.js" install chromium

cd "$work/site"
corepack pnpm install --frozen-lockfile
corepack pnpm run docs:build-cli-pilot
ASTRO_NODE="$work/runtime/node_modules/.bin/node" \
PLAYWRIGHT_DIR="$work/browser/node_modules/playwright-core" \
bash bench/run.sh "$work"
```

The runner writes `samples.json` in the temporary directory and stops its
listeners and Docker containers on exit. Use `CLI_BENCH_ROUNDS=3` for a quick
check; leave it unset for the nine-round benchmark.
