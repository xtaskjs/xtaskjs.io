// Keep this guide aligned with the published global release, not with unreleased workspace changes.
const releaseVersion = "1.0.0";
const releaseUrl = `https://github.com/xtaskjs/xtask/releases/tag/release/v${releaseVersion}`;

const packages = [
  {
    slug: "core",
    version: "1.1.0",
    en: { title: "Trusted client identity", text: "The optional request.clientIdentity contains ip, peerIp, and source. Built-in adapters use the socket peer by default. Configure clientIdentity.trustProxy explicitly in Core when traffic passes through a trusted reverse proxy." },
    es: { title: "Identidad de cliente de confianza", text: "El campo opcional request.clientIdentity contiene ip, peerIp y source. Los adaptadores integrados usan por defecto la IP del socket. Si hay un proxy inverso de confianza, configúralo de forma explícita con clientIdentity.trustProxy en Core." },
  },
  {
    slug: "express-http",
    version: "2.0.0",
    en: { title: "Express compatibility and views", text: "Use a patched Express release within ^4.18.0 or ^5.3.0. Register fallback views by identifier in templateEngine.views; model values are escaped. Custom and native engines retain their own rendering rules. The standalone adapter follows the Express trust proxy setting; the Core shortcut uses Core’s own clientIdentity.trustProxy. For intentionally trusted markup, use trustedHtml() with a triple-brace placeholder; the helper does not sanitize." },
    es: { title: "Compatibilidad de Express y vistas", text: "Usa una versión de Express con los parches de seguridad dentro de ^4.18.0 o ^5.3.0. Registra las vistas del motor integrado por identificador en templateEngine.views; los valores del modelo se escapan. Los motores nativos y personalizados mantienen sus propias reglas. El adaptador independiente respeta trust proxy de Express; el acceso directo de Core usa clientIdentity.trustProxy de Core. Para HTML de confianza, usa trustedHtml() con un marcador de triple llave; el helper no sanitiza." },
  },
  {
    slug: "fastify-http",
    version: "2.0.0",
    en: { title: "Fastify 5 and explicit public assets", text: "Use Fastify 5.12.2 or newer in the 5.x line. Static serving is off by default. Set an absolute staticFiles.publicPath and an explicit staticFiles.urlPrefix (for example, /assets), then update asset URLs. At a dedicated mount, missing GET assets return 404 instead of falling through to controllers. Register fallback views by identifier. Only application-authored or already-sanitized markup should use trustedHtml() with triple braces. Apply immutable caching only to successful responses for fingerprinted public assets." },
    es: { title: "Fastify 5 y configuración explícita de archivos públicos", text: "Usa Fastify 5.12.2 o posterior dentro de la rama 5.x. Los estáticos están desactivados por defecto. Define una ruta absoluta en staticFiles.publicPath y un prefijo explícito en staticFiles.urlPrefix (por ejemplo, /assets); después, actualiza las URL. Bajo ese prefijo, una petición GET de un archivo inexistente devuelve 404 sin llegar a los controladores. Registra las vistas del motor integrado por identificador. Usa trustedHtml() con triple llave solo para HTML propio o ya sanitizado. Usa caché inmutable solo para respuestas correctas de archivos públicos con huella en el nombre." },
  },
  {
    slug: "throttler",
    version: "2.0.0",
    en: { title: "Rate limits behind a proxy", text: "The default key uses the normalized client IP, then the socket peer; the limiter does not interpret forwarding headers. Configure proxy trust in the HTTP adapter. Custom keyGenerator functions and memory and Redis stores keep working." },
    es: { title: "Límites de peticiones detrás de un proxy", text: "La clave por defecto usa la IP de cliente normalizada y, si falta, la del socket. El limitador no interpreta cabeceras de reenvío. Configura la confianza del proxy en el adaptador HTTP. Se mantienen los keyGenerator personalizados y los almacenes en memoria y Redis." },
  },
  {
    slug: "config",
    version: "2.0.0",
    en: { title: "Configuration with Zod 4", text: "Upgrade configuration schemas from Zod 3 before updating. This package requires Zod 4.6.6 or newer in the Zod 4 line." },
    es: { title: "Configuración con Zod 4", text: "Migra los esquemas de configuración desde Zod 3 antes de actualizar. Este paquete requiere Zod 4.6.6 o posterior dentro de la rama 4." },
  },
  {
    slug: "validation",
    version: "2.0.0",
    en: { title: "Validation with Zod or Valibot", text: "If you use the Zod adapter, migrate Zod 3 schemas to Zod 4.6.6 or newer in the 4.x line. The Valibot adapter is unaffected." },
    es: { title: "Validación con Zod o Valibot", text: "Si usas el adaptador de Zod, migra los esquemas de Zod 3 a Zod 4.6.6 o posterior dentro de la rama 4.x. El adaptador de Valibot no cambia." },
  },
  {
    slug: "mailer",
    version: "2.0.0",
    en: { title: "Node.js and mail transports", text: "Requires Node.js 20+, Nodemailer 10 and Handlebars 4.7.10 or later in Handlebars 4. Existing inline, Handlebars and EJS templates do not need changes. Retest delivery if you use Nodemailer directly or supply a custom transport." },
    es: { title: "Node.js y transportes de correo", text: "Requiere Node.js 20+, Nodemailer 10 y Handlebars 4.7.10 o posterior dentro de la rama 4. Las plantillas inline, Handlebars y EJS existentes no requieren cambios. Vuelve a probar el envío si usas Nodemailer directamente o aportas un transporte personalizado." },
  },
  {
    slug: "mcp",
    version: "1.0.3",
    en: { title: "Dependency maintenance", text: "This release updates dependencies; it does not announce a new MCP API." },
    es: { title: "Mantenimiento de dependencias", text: "Esta versión actualiza dependencias; no anuncia una API nueva de MCP." },
  },
  {
    slug: "socket-io",
    version: "1.0.25",
    en: { title: "Dependency maintenance", text: "This release updates dependencies; it does not announce changes to the gateway API." },
    es: { title: "Mantenimiento de dependencias", text: "Esta versión actualiza dependencias; no anuncia cambios en la API de los gateways." },
  },
] as const;

const updates110 = [
  ["bots", "2.0.0", "Update the optional Slack (4.7.3+) and Baileys (6.7.24+) peer dependencies and refresh your lockfile.", "Actualiza las dependencias opcionales de Slack (4.7.3 o posterior) y Baileys (6.7.24 o posterior) y regenera tu lockfile."],
  ["fastify-http", "3.0.0", "Dedicated static mounts now limit requests by default. Review the limit if the app sits behind a proxy or CDN.", "Los prefijos dedicados a archivos estáticos limitan las peticiones por defecto. Revisa el límite si la aplicación está detrás de un proxy o una CDN."],
  ["internationalization", "1.0.31", "Improves locale normalization, fallback and translation placeholder handling.", "Mejora la normalización de idiomas, el idioma de respaldo y el tratamiento de marcadores de traducción."],
  ["queues", "1.0.29", "Redacts broker credentials in hooks and improves MQTT topic prefix handling.", "Oculta las credenciales del broker en los hooks y mejora el tratamiento de prefijos MQTT."],
  ["security", "1.0.35", "Hardens the parsing of Bearer authorization headers.", "Refuerza la validación de las cabeceras de autorización Bearer."],
] as const;

export function getDocumentationRelease(locale: string) {
  const language = /^es(?:-|$)/i.test(locale) ? "es" : "en";
  const labels = language === "es"
    ? {
        title: "Guía de actualización de xTaskJS",
        legacyTitle: `Antes de actualizar a xTaskJS ${releaseVersion}`,
        intro: "Esta es la versión global. Cada paquete conserva su propia versión en npm.",
        notes: "Ver notas de la versión en GitHub",
        packageTitle: "Compatibilidad y migración",
        allPackages: "Ver todos los cambios de la versión",
      }
    : {
        title: "xTaskJS upgrade guide",
        legacyTitle: `Before upgrading to xTaskJS ${releaseVersion}`,
        intro: "This is the global release. Each package keeps its own npm version.",
        notes: "Read the release notes on GitHub",
        packageTitle: "Compatibility and migration",
        allPackages: "See all changes in this release",
      };

  return {
    ...labels,
    version: releaseVersion,
    url: releaseUrl,
    update: {
      title: language === "es" ? "Novedades de xTaskJS 1.1.0" : "What’s new in xTaskJS 1.1.0",
      url: "https://github.com/xtaskjs/xtask/releases/tag/release/v1.1.0",
      packages: updates110.map(([slug, version, en, es]) => ({
        name: `@xtaskjs/${slug}`,
        href: `/documentation/packages/${slug}`,
        version,
        text: language === "es" ? es : en,
      })),
    },
    packages: packages.map((entry) => ({
      slug: entry.slug,
      name: `@xtaskjs/${entry.slug}`,
      version: entry.version,
      href: `/documentation/packages/${entry.slug}`,
      ...entry[language],
    })),
  };
}
