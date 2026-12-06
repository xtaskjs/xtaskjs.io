# Static CLI documentation pilot (#7)

Run from the root of `xtaskjs.io` with Node.js 22 and the pinned pnpm version:

```sh
pnpm install --frozen-lockfile
pnpm run docs:build-cli-pilot
pnpm run docs:preview-cli-pilot
```

Open [the local preview](http://127.0.0.1:4173/documentation/cli). The preview
reuses the site's locale negotiation and locale-cookie handling only for the
entry redirect. That redirect is private and not
cacheable. Each explicit locale URL, `/documentation/cli/en-US/` and
`/documentation/cli/es-ES/`, serves the same static bytes regardless of
request headers or cookies. The language switch links directly to the other
file. This preview serves only the pilot and its assets; links to other parts
of the site are retained for comparison but need the main application.

The build writes the localized pages, CSS, JS and logo to `dist/cli-pilot`.
It uses xTaskJS DI and an explicit locale context, the existing CLI view
model, and the same Handlebars view, layout, helpers and partials as the
server-rendered route. It does not start the application, load sessions
or require PostgreSQL or Redis. Only signed-out navigation is rendered.
No personalized account HTML is generated or eligible for a shared cache.

The pilot puts CSS, JS and the logo under `/assets/` with a SHA-256
fingerprint in each filename. The preview serves only these versioned
files with `Cache-Control: public, max-age=31536000, immutable`. Localized HTML
must revalidate, and the negotiation redirect remains private and uncacheable.
On a static host, apply the same split; do not make HTML immutable.

With JavaScript disabled, installation instructions and examples are already
in the HTML, section links work, and commands and options expand natively via
`details`/`summary`. A `noscript` language switch remains available on mobile.
JavaScript only enhances the experience.

## Optional copy-command island (#8)

```sh
pnpm run docs:build-cli-pilot --island
pnpm run docs:preview-cli-pilot --island
```

Open the CLI preview and expand **Copy installation commands** on the first
installation card. A small loader imports that card's versioned module only
on the first expansion. There is no page-wide hydration, shared browser
framework or backend import. The module enhances existing HTML and adds its
clipboard button only when supported. Manually selecting and copying the
rendered code works without JavaScript, if the module fails to load, or if
clipboard permission is denied. The message and controls are localized.

This flag builds into `dist/cli-pilot-island`, leaving the plain pilot and its
benchmark baseline unchanged. It does not create `@xtaskjs/web`.

The production route `/documentation/cli` and its private caching stay
unchanged. Do not mount the preview in production. See the [mobile benchmark](./cli-static-benchmark.md) for the Astro comparison.
