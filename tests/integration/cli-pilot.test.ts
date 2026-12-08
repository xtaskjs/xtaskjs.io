import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { once } from "node:events";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { buildCliPilotAssets } from "../../scripts/cli-pilot-assets";
import { buildCliPilot } from "../../scripts/cli-pilot";
import { createCliPilotPreview } from "../../scripts/preview-cli-pilot";

test("builds public, localized CLI HTML that is independent of request state", async (t) => {
  const output = await mkdtemp(path.join(os.tmpdir(), "xtask-cli-pilot-"));
  t.after(() => rm(output, { recursive: true, force: true }));
  await buildCliPilot(output);

  const en = await readFile(path.join(output, "documentation/cli/en-US/index.html"), "utf8");
  const es = await readFile(path.join(output, "documentation/cli/es-ES/index.html"), "utf8");
  assert.match(en, /<html lang="en">/);
  assert.match(es, /<html lang="es">/);
  assert.notEqual(en.match(/<h1>.*<\/h1>/)?.[0], es.match(/<h1>.*<\/h1>/)?.[0]);
  for (const html of [en, es]) {
    const main = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)?.[1] ?? "";
    for (const section of ["install", "commands", "options", "troubleshooting", "notes"]) {
      assert.match(main, new RegExp(`id="${section}"`));
    }
    assert.match(html, /<aside class="docs-reader-index">[\s\S]*?href="#install"/);
    assert.doesNotMatch(html, /data-cli-copy=|cli-island-loader/);
    assert.match(main, /<figure class="docs-code">[\s\S]*?<pre><code>/);
    assert.match(main, /<noscript>[\s\S]*?hreflang="es-ES"[\s\S]*?<\/noscript>/);
    assert.match(html, /npm install -g @xtaskjs\/cli/);
    assert.doesNotMatch(html, /site\.docs\.cli\.|nav-user-chip|action="\/logout"/);
    assert.match(html, /href="\/documentation\/cli\/en-US\/"[^>]*hreflang="en-US"/);
    assert.match(html, /href="\/documentation\/cli\/es-ES\/"[^>]*hreflang="es-ES"/);
  }
  assert.match(en, /href="\/documentation\/cli\/en-US\/" class="language-chip language-chip-active"/);
  assert.match(es, /href="\/documentation\/cli\/es-ES\/" class="language-chip language-chip-active"/);

  const app = await createCliPilotPreview(output);
  const server = app.listen(0, "127.0.0.1");
  t.after(() => new Promise<void>((resolve, reject) =>
    server.close((error) => error ? reject(error) : resolve())
  ));
  await once(server, "listening");
  const origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  for (const [query, headers, locale] of [
    ["", {}, "en-US"],
    ["", { "Accept-Language": "es" }, "es-ES"],
    ["", { Cookie: "xtask_locale=es-ES", "Accept-Language": "en-US" }, "es-ES"],
    ["?locale=es-ES", {}, "es-ES"],
    ["?locale=en-US", { Cookie: "xtask_locale=es-ES" }, "es-ES"],
  ] as ReadonlyArray<[string, Record<string, string>, string]>) {
    const response = await fetch(`${origin}/documentation/cli${query}`, { headers, redirect: "manual" });
    assert.equal(response.status, 302);
    assert.equal(response.headers.get("location"), `/documentation/cli/${locale}/`, `${query} ${JSON.stringify(headers)}`);
    assert.equal(response.headers.get("cache-control"), "private, no-store");
    assert.equal(response.headers.has("set-cookie"), query.length > 0);
    await response.arrayBuffer();
  }

  for (const [locale, html] of [["en-US", en], ["es-ES", es]] as const) {
    const response = await fetch(`${origin}/documentation/cli/${locale}/`, {
      headers: { Cookie: "xtask_locale=es-ES; session=example", "Accept-Language": "en-US" },
    });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("set-cookie"), null);
    assert.equal(response.headers.get("cache-control"), "public, max-age=0, must-revalidate");
    assert.equal(await response.text(), html);
  }
  for (const [name, ext] of [["styles", "css"], ["nav", "js"], ["logo", "svg"]]) {
    const asset = en.match(new RegExp(`"/assets/${name}\\.[a-f0-9]{64}\\.${ext}"`))?.[0]?.slice(1, -1);
    assert.ok(asset);
    assert.ok(es.includes(`"${asset}"`));
    const response = await fetch(`${origin}${asset}`);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "public, max-age=31536000, immutable");
    const hash = createHash("sha256").update(Buffer.from(await response.arrayBuffer())).digest("hex");
    assert.equal(asset, `/assets/${name}.${hash}.${ext}`);
  }
  await writeFile(path.join(output, "assets/styles.css"), "body{}");
  const unversioned = await fetch(`${origin}/assets/styles.css`);
  assert.equal(unversioned.status, 200);
  assert.equal(unversioned.headers.get("cache-control"), "public, max-age=0, must-revalidate");
  await unversioned.arrayBuffer();
});

test("changing bytes updates only the affected asset URL", async (t) => {
  const output = await mkdtemp(path.join(os.tmpdir(), "xtask-cli-versioned-"));
  const source = await mkdtemp(path.join(os.tmpdir(), "xtask-cli-sources-"));
  t.after(() => Promise.all([output, source].map((directory) => rm(directory, { recursive: true, force: true }))));
  await writeFile(path.join(source, "styles.css"), "body{}");
  await writeFile(path.join(source, "nav.js"), "");
  await writeFile(path.join(source, "logo.svg"), "<svg/>");
  const first = await buildCliPilotAssets(output, source);
  assert.deepEqual(await buildCliPilotAssets(output, source), first);

  await writeFile(path.join(source, "styles.css"), "body{color:black}");
  const second = await buildCliPilotAssets(output, source);
  assert.notEqual(second.style, first.style);
  assert.equal(second.script, first.script);
  assert.equal(second.logo, first.logo);
  assert.equal(await readFile(path.join(output, first.style), "utf8"), "body{}");
  assert.equal(await readFile(path.join(output, second.style), "utf8"), "body{color:black}");
});

test("the optional island emits one deferred component and leaves a manual-copy fallback", async (t) => {
  const output = await mkdtemp(path.join(os.tmpdir(), "xtask-cli-island-"));
  t.after(() => rm(output, { recursive: true, force: true }));
  await buildCliPilot(output, { island: true });
  for (const [locale, title] of [
    ["en-US", "Copy installation commands"],
    ["es-ES", "Copiar los comandos de instalación"],
  ]) {
    const html = await readFile(path.join(output, "documentation/cli", locale, "index.html"), "utf8");
    const modules = [...html.matchAll(/<script type="module" src="([^"]+)"/g)];
    assert.equal(modules.length, 1);
    const loader = modules[0][1]!;
    const island = html.match(/data-cli-copy="(\/assets\/cli-copy-install\.[a-f0-9]{64}\.js)"/)?.[1];
    assert.match(loader, /^\/assets\/cli-island-loader\.[a-f0-9]{64}\.js$/);
    assert.ok(island);
    assert.ok(!html.includes(`src="${island}"`));
    assert.match(html, /data-cli-copy-controls hidden/);
    assert.ok(html.includes(`<summary>${title}</summary>`));
    assert.match(html, /<pre><code>npm install -g @xtaskjs\/cli/);
    for (const url of [loader, island]) {
      const bytes = await readFile(path.join(output, url));
      assert.ok(url.includes(createHash("sha256").update(bytes).digest("hex")));
    }
  }
});
