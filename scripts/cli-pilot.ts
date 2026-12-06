import "reflect-metadata";
import { copyFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { Container } from "@xtaskjs/core";
import {
  initializeInternationalizationIntegration,
  InternationalizationService,
} from "@xtaskjs/internationalization";
import { create } from "express-handlebars";
import { DocumentationService } from "../src/documentation/application/documentation.service";
import { handlebarsHelpers } from "../src/shared/infrastructure/http/handlebars-helpers";
import { SITE_LOCALES, toHtmlLang } from "../src/shared/infrastructure/internationalization/site-locales";
import "../src/shared/infrastructure/internationalization/site.internationalization";

export const CLI_PILOT_OUTPUT = path.resolve("dist", "cli-pilot");

const staticPathFor = (locale: (typeof SITE_LOCALES)[number]["locale"]): string =>
  `/documentation/cli/${locale}/`;

export async function buildCliPilot(outputDir = CLI_PILOT_OUTPUT): Promise<void> {
  const container = new Container();
  await initializeInternationalizationIntegration(container);
  container.register(DocumentationService, { scope: "singleton" });
  const documentation = container.get(DocumentationService);
  const intl = new InternationalizationService();
  const views = path.resolve("views");
  const engine = create({
    extname: ".hbs",
    defaultLayout: "main",
    layoutsDir: path.join(views, "layouts"),
    partialsDir: path.join(views, "partials"),
    helpers: handlebarsHelpers,
  });

  for (const { locale } of SITE_LOCALES) {
    // Only the public view model can enter the artifact. No request or viewer is passed.
    const html = await intl.runWithLocale(locale, () =>
      engine.renderView(path.join(views, "documentation-cli.hbs"), {
        ...documentation.getCliViewModel(),
        htmlLang: toHtmlLang(locale),
        localeOptions: SITE_LOCALES.map((option) => ({
          ...option,
          href: staticPathFor(option.locale),
          isCurrent: option.locale === locale,
        })),
      })
    );
    const directory = path.join(outputDir, "documentation", "cli", locale);
    await mkdir(directory, { recursive: true });
    await writeFile(path.join(directory, "index.html"), html);
  }

  for (const file of ["styles.css", "nav.js", "logo.svg"]) {
    await copyFile(path.join("public", file), path.join(outputDir, file));
  }
}

if (require.main === module) {
  buildCliPilot()
    .then(() => console.log(`CLI pilot generated in ${CLI_PILOT_OUTPUT}`))
    .catch((error: unknown) => {
      console.error(error);
      process.exitCode = 1;
    });
}
