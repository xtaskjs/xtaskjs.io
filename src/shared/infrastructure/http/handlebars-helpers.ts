import Handlebars from "handlebars";
import { NEWS_MARKDOWN_LIMIT, renderNewsMarkdown } from "../../../news/infrastructure/http/news-markdown";
import { InternationalizationService } from "@xtaskjs/internationalization";

const internationalization = new InternationalizationService();

const toTranslateOptions = (hash?: Record<string, unknown>) => {
  const { count, locale, fallbackLocale, namespace, defaultValue, ...params } = hash || {};
  const options: Record<string, unknown> = {
    locale,
    fallbackLocale,
    namespace,
    defaultValue,
  };

  if (typeof count === "number") {
    options.count = count;
  } else if (typeof count === "string" && count.trim() !== "" && Number.isFinite(Number(count))) {
    options.count = Number(count);
  }

  if (Object.keys(params).length > 0) {
    options.params = params;
  }

  return options;
};

const HTML_ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};
const SAFE_DOCS_HREF = /^(\/(?!\/)|#|https:\/\/)/;

/**
 * Renders documentation prose: escapes HTML first, then applies `code`, **bold**, and
 * [label](href) for internal paths, fragments, and https URLs only.
 */
export const renderDocsInline = (value: unknown): Handlebars.SafeString => {
  // Handlebars.escapeExpression also escapes backticks, which the inline syntax needs.
  const escaped = (typeof value === "string" ? value : String(value ?? "")).replace(
    /[&<>"']/g,
    (character) => HTML_ESCAPES[character] ?? character
  );
  const html = escaped
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (match, label: string, href: string) => {
      if (!SAFE_DOCS_HREF.test(href)) {
        return match;
      }
      const external = href.startsWith("https://");
      return `<a href="${href}"${external ? ' rel="noreferrer"' : ""}>${label}</a>`;
    });
  return new Handlebars.SafeString(html);
};

export const handlebarsHelpers = {
  gt: (a: number, b: number): boolean => a > b,
  ne: (a: unknown, b: unknown): boolean => a !== b,
  docsInline: (value: unknown): Handlebars.SafeString => renderDocsInline(value),
  newsMarkdownLimit: (): number => NEWS_MARKDOWN_LIMIT,
  newsMarkdown: (value: unknown): Handlebars.SafeString =>
    new Handlebars.SafeString(renderNewsMarkdown(typeof value === "string" ? value : "")),
  eq: (a: unknown, b: unknown): boolean => a === b,
  ternary: (condition: unknown, whenTrue: unknown, whenFalse: unknown): unknown =>
    condition ? whenTrue : whenFalse,
  t: (key: string, options: Handlebars.HelperOptions): string => {
    return internationalization.t(key, toTranslateOptions(options.hash));
  },
  formatDate: (value: Date | string | number, options: Handlebars.HelperOptions): string => {
    try {
      return internationalization.formatDate(value, options.hash || {});
    } catch {
      return "";
    }
  },
  formatDateTime: (value: Date | string | number, options: Handlebars.HelperOptions): string => {
    try {
      return internationalization.formatDateTime(value, options.hash || {});
    } catch {
      return "";
    }
  },
  safeString: (value: string): Handlebars.SafeString => new Handlebars.SafeString(value),
};
