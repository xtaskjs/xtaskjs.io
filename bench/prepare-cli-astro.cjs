const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const [pilotDir, astroDir] = process.argv.slice(2);
assert.ok(pilotDir && astroDir, "Usage: node prepare-cli-astro.cjs PILOT_DIR ASTRO_PROJECT");
fs.mkdirSync(path.join(astroDir, "src/pages/documentation/cli"), { recursive: true });
fs.cpSync(path.join(pilotDir, "assets"), path.join(astroDir, "public/assets"), { recursive: true });
for (const [locale, lang] of [["en-US", "en"], ["es-ES", "es"]]) {
  const html = fs.readFileSync(path.join(pilotDir, "documentation/cli", locale, "index.html"), "utf8");
  const head = html.match(/<head>([\s\S]*?)<\/head>/)?.[1];
  const body = html.match(/<body>([\s\S]*?)<\/body>/)?.[1];
  assert.ok(head && body);
  // Only public, local build output is used. Astro emits the same content without hydration.
  fs.writeFileSync(path.join(astroDir, "src/pages/documentation/cli", locale + ".astro"), [
    "---",
    "const head = " + JSON.stringify(head) + ";",
    "const body = " + JSON.stringify(body) + ";",
    "---",
    '<html lang="' + lang + '"><head><Fragment set:html={head} /></head>',
    '<body><Fragment set:html={body} /></body></html>',
    "",
  ].join("\n"));
}

