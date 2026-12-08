import test from "node:test";
import assert from "node:assert/strict";
import { renderDocsInline } from "../../src/shared/infrastructure/http/handlebars-helpers";

test("renderDocsInline formats code, bold and safe links", () => {
  assert.equal(
    renderDocsInline("Use `@Get(\"/\")` and **DI**, see [Providers](/documentation/providers).").toString(),
    'Use <code>@Get(&quot;/&quot;)</code> and <strong>DI</strong>, see <a href="/documentation/providers">Providers</a>.'
  );
  assert.equal(
    renderDocsInline("[repo](https://github.com/xtaskjs/xtask)").toString(),
    '<a href="https://github.com/xtaskjs/xtask" rel="noreferrer">repo</a>'
  );
});

test("renderDocsInline escapes HTML and refuses unsafe links", () => {
  assert.equal(renderDocsInline("<script>alert(1)</script>").toString(), "&lt;script&gt;alert(1)&lt;/script&gt;");
  assert.equal(renderDocsInline("[x](javascript:alert(1))").toString(), "[x](javascript:alert(1))");
  assert.equal(renderDocsInline("[x](//evil.example)").toString(), "[x](//evil.example)");
});
