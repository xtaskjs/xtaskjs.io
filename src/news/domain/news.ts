export type NewsLocale = "en-US" | "es-ES";

export const resolveNewsLocale = (locale: unknown): NewsLocale =>
  locale === "es-ES" ? "es-ES" : "en-US";

export type NewsTranslation = {
  readonly title: string;
  readonly summary: string;
  readonly content: string;
  readonly isPublished: boolean;
};

export type News = NewsTranslation & {
  readonly id: number;
  readonly slug: string;
  readonly imageUrl: string | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
  readonly translations: Readonly<Partial<Record<NewsLocale, NewsTranslation>>>;
};

export type CreateNewsInput = NewsTranslation & {
  readonly locale: NewsLocale;
  readonly slug: string;
  readonly imageUrl: string | null;
};

export type UpdateNewsInput = NewsTranslation & {
  readonly locale: NewsLocale;
  readonly imageUrl?: string | null;
};

export const hasNewsTranslations = (news: News): boolean =>
  Boolean(news.translations?.["es-ES"] || news.translations?.["en-US"]);

export const newsForEditing = (news: News, locale: NewsLocale): News =>
  !hasNewsTranslations(news)
    ? news
    : { ...news, ...(news.translations[locale] ?? { title: "", summary: "", content: "", isPublished: false }) };
