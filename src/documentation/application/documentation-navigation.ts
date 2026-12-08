// Sidebar structure for the documentation reader. The order of the items here is also
// the reading order used by the previous/next links at the bottom of each page.

export type DocsNavItem = {
  readonly href: string;
  readonly label: string;
  readonly isCurrent: boolean;
  readonly external?: boolean;
};

export type DocsNavGroup = {
  readonly title: string;
  readonly items: readonly DocsNavItem[];
  readonly hasCurrent: boolean;
};

export type DocsPager = {
  readonly previous?: DocsNavItem;
  readonly next?: DocsNavItem;
  readonly previousLabel: string;
  readonly nextLabel: string;
};

type Label = { readonly en: string; readonly es: string };
type NavEntry = { readonly href: string; readonly label: Label; readonly external?: boolean };
type NavGroupDefinition = { readonly title: Label; readonly entries: readonly NavEntry[] };

const pkg = (slug: string, en: string, es = en): NavEntry => ({
  href: `/documentation/packages/${slug}`,
  label: { en, es },
});

const page = (path: string, en: string, es = en): NavEntry => ({
  href: path ? `/documentation/${path}` : "/documentation",
  label: { en, es },
});

const groups: readonly NavGroupDefinition[] = [
  {
    title: { en: "Introduction", es: "Introducción" },
    entries: [
      page("", "Introduction", "Introducción"),
      page("first-steps", "First steps", "Primeros pasos"),
      page("architecture", "How it works", "Cómo funciona"),
    ],
  },
  {
    title: { en: "Fundamentals", es: "Fundamentos" },
    entries: [
      page("controllers", "Controllers", "Controladores"),
      page("providers", "Providers"),
      page("lifecycle", "Lifecycle events", "Eventos del ciclo de vida"),
      pkg("core", "Core and bootstrap", "Core y arranque"),
      pkg("common", "Common decorators", "Decoradores comunes"),
    ],
  },
  {
    title: { en: "HTTP platforms", es: "Plataformas HTTP" },
    entries: [pkg("express-http", "Express"), pkg("fastify-http", "Fastify")],
  },
  {
    title: { en: "Techniques", es: "Técnicas" },
    entries: [
      pkg("config", "Configuration", "Configuración"),
      pkg("validation", "Validation", "Validación"),
      pkg("value-objects", "Value objects"),
      pkg("typeorm", "Database (TypeORM)", "Base de datos (TypeORM)"),
      pkg("cache", "Caching", "Caché"),
      pkg("queues", "Queues", "Colas"),
      pkg("scheduler", "Task scheduling", "Tareas programadas"),
      pkg("mailer", "Mail", "Correo"),
      pkg("internationalization", "Internationalization", "Internacionalización"),
    ],
  },
  {
    title: { en: "Security", es: "Seguridad" },
    entries: [
      pkg("security", "Authentication", "Autenticación"),
      pkg("throttler", "Rate limiting", "Límite de peticiones"),
    ],
  },
  {
    title: { en: "Architecture patterns", es: "Patrones de arquitectura" },
    entries: [pkg("cqrs", "CQRS"), pkg("event-source", "Event sourcing")],
  },
  {
    title: { en: "Realtime and integrations", es: "Tiempo real e integraciones" },
    entries: [pkg("socket-io", "WebSockets"), pkg("bots", "Bots"), pkg("mcp", "MCP")],
  },
  {
    title: { en: "Testing", es: "Pruebas" },
    entries: [pkg("testing", "Testing", "Pruebas")],
  },
  {
    title: { en: "CLI", es: "CLI" },
    entries: [page("cli", "Command reference", "Referencia de comandos")],
  },
  {
    title: { en: "Reference", es: "Referencia" },
    entries: [
      page("packages", "All packages", "Todos los paquetes"),
      page("decorators", "Decorators", "Decoradores"),
      page("samples", "Samples", "Ejemplos"),
    ],
  },
  {
    title: { en: "Migration", es: "Migración" },
    entries: [
      page("upgrade", "Upgrading to 1.0.0", "Actualizar a 1.0.0"),
      { href: "https://github.com/xtaskjs/xtask", label: { en: "GitHub", es: "GitHub" }, external: true },
    ],
  },
];

const language = (locale: string): "en" | "es" => (/^es(?:-|$)/i.test(locale) ? "es" : "en");

export const buildDocsNavigation = (
  locale: string,
  currentHref: string
): { readonly docsNav: readonly DocsNavGroup[]; readonly pager: DocsPager } => {
  const lang = language(locale);
  const docsNav = groups.map((group) => {
    const items = group.entries.map((entry) => ({
      href: entry.href,
      label: entry.label[lang],
      isCurrent: entry.href === currentHref,
      ...(entry.external ? { external: true } : {}),
    }));
    return { title: group.title[lang], items, hasCurrent: items.some((item) => item.isCurrent) };
  });

  const readingOrder = docsNav.flatMap((group) => group.items).filter((item) => !item.external);
  const index = readingOrder.findIndex((item) => item.href === currentHref);

  return {
    docsNav,
    pager: {
      previous: index > 0 ? readingOrder[index - 1] : undefined,
      next: index >= 0 && index < readingOrder.length - 1 ? readingOrder[index + 1] : undefined,
      previousLabel: lang === "es" ? "Anterior" : "Previous",
      nextLabel: lang === "es" ? "Siguiente" : "Next",
    },
  };
};

/** The sidebar group and readable title for a package page, e.g. "Techniques" / "Caching". */
export const describePackagePage = (
  locale: string,
  slug: string
): { readonly group: string; readonly label: string } | undefined => {
  const lang = language(locale);
  const href = `/documentation/packages/${slug}`;
  for (const group of groups) {
    const entry = group.entries.find((candidate) => candidate.href === href);
    if (entry) {
      return { group: group.title[lang], label: entry.label[lang] };
    }
  }
  return undefined;
};

/** Package slugs grouped as in the sidebar, used by the package index page. */
export const packageCategories = (locale: string): readonly { readonly title: string; readonly slugs: readonly string[] }[] => {
  const lang = language(locale);
  return groups
    .map((group) => ({
      title: group.title[lang],
      slugs: group.entries
        .filter((entry) => entry.href.startsWith("/documentation/packages/"))
        .map((entry) => entry.href.slice("/documentation/packages/".length)),
    }))
    .filter((group) => group.slugs.length > 0);
};
