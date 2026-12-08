import test from "node:test";
import assert from "node:assert/strict";
import { NEWS_MARKDOWN_LIMIT, renderNewsMarkdown } from "../../src/news/infrastructure/http/news-markdown";

test("formats Markdown and keeps line breaks in existing plain-text news", () => {
  const html = renderNewsMarkdown([
    "## Release", "First line", "Second line", "",
    "**Bold** and *italic* with [docs](/documentation).", "",
    "- First bullet", "- Second bullet", "", "> Quote", "",
    "~~~ts", "const value = 2;", "~~~",
  ].join("\n"));
  assert.match(html, /<h2>Release<\/h2>/);
  assert.match(html, /First line<br>\nSecond line/);
  assert.match(html, /<strong>Bold<\/strong> and <em>italic<\/em>/);
  assert.match(html, /href="\/documentation"/);
  assert.match(html, /<ul>[\s\S]*<li>Second bullet<\/li>/);
  assert.match(html, /<blockquote>/);
  assert.match(html, /<pre><code class="language-ts">const value = 2;/);
});

test("treats HTML as text and leaves unsupported links and embeds inactive", () => {
  const html = renderNewsMarkdown("<em>Literal</em> [FTP](ftp://example.com) ![Cover](https://example.com/cover.png)");
  assert.match(html, /&lt;em&gt;Literal&lt;\/em&gt;/);
  assert.doesNotMatch(html, /<em>|<a |<img /);
});

test("keeps oversized legacy text readable without parsing it as markup", () => {
  const html = renderNewsMarkdown("**Legacy** <em>Literal</em>\n" + "x".repeat(NEWS_MARKDOWN_LIMIT));
  assert.match(html, /^\*\*Legacy\*\* &lt;em&gt;Literal&lt;\/em&gt;<br>/);
});
