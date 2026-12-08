import type { News } from "../../../news/domain/news";

const dateFormatter = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeStyle: "short",
});

export type NewsViewModel = Omit<News, "translations"> & {
  readonly createdAtLabel: string;
  readonly updatedAtLabel: string;
};

export const toNewsViewModel = (
  { translations: _translations, ...news }: News,
  formatDateTime: (value: Date) => string = (value) => dateFormatter.format(value)
): NewsViewModel => ({
  ...news,
  imageUrl: news.imageUrl ?? null,
  createdAtLabel: formatDateTime(news.createdAt),
  updatedAtLabel: formatDateTime(news.updatedAt),
});

export const normalizeText = (value: unknown): string =>
  String(value ?? "").trim();
