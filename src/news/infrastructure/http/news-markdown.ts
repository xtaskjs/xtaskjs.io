import MarkdownIt from "markdown-it";

export const NEWS_MARKDOWN_LIMIT = 16_000;

const markdown = new MarkdownIt({ html: false, breaks: true, maxNesting: 24 });
// Cover images are uploaded separately. Don't embed remote resources in articles or drafts.
markdown.renderer.rules.image = (tokens, index) =>
  markdown.utils.escapeHtml(tokens[index].content);
const validateDefaultLink = markdown.validateLink.bind(markdown);
markdown.validateLink = (url) =>
  validateDefaultLink(url) && /^(?:https?:\/\/|mailto:|\/(?![\/\\])|#)/i.test(url);

export const renderNewsMarkdown = (source: string): string => {
  // Keep old long-form entries readable without feeding unbounded input into the parser.
  if (source.length > NEWS_MARKDOWN_LIMIT) {
    return markdown.utils.escapeHtml(source).replace(/\r\n?|\n/g, "<br>\n");
  }
  return markdown.render(source);
};
