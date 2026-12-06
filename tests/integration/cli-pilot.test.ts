import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import test from "node:test";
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
    assert.match(response.headers.get("cache-control") ?? "", /^public\b/);
    assert.equal(await response.text(), html);
  }
  for (const file of ["styles.css", "nav.js", "logo.svg"]) {
    const response = await fetch(`${origin}/${file}`);
    assert.equal(response.status, 200);
    await response.arrayBuffer();
  }
});
