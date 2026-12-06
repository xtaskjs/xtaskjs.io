import "reflect-metadata";
import express from "express";
import { initializeInternationalizationIntegration } from "@xtaskjs/internationalization";
import { attachInternationalizationRequestState } from "../src/shared/infrastructure/http/internationalization-request.middleware";
import "../src/shared/infrastructure/internationalization/site.internationalization";

import { isVersionedCliAsset, resolveCliPilotOutput } from "./cli-pilot-assets";

export async function createCliPilotPreview(output = resolveCliPilotOutput()) {
  await initializeInternationalizationIntegration();
  const app = express();

  // Negotiate only at the entry point; shared HTML is keyed by the explicit locale URL.
  app.get("/documentation/cli", (request, response, next) => {
    response.set("Cache-Control", "private, no-store");
    response.vary("Accept-Language").vary("Cookie");
    attachInternationalizationRequestState(request, response, next);
  }, (_request, response) => {
    response.redirect(`/documentation/cli/${response.locals.currentLocale}/`);
  });
  app.use(express.static(output, {
    setHeaders(response, filePath) {
      response.setHeader("Cache-Control", isVersionedCliAsset(output, filePath)
        ? "public, max-age=31536000, immutable"
        : "public, max-age=0, must-revalidate");
    },
  }));
  return app;
}

if (require.main === module) {
  createCliPilotPreview(resolveCliPilotOutput(process.argv.includes("--island")))
    .then((app) => {
      app.listen(4173, "127.0.0.1", () => {
        console.log("CLI pilot preview: http://127.0.0.1:4173/documentation/cli");
      });
    })
    .catch((error: unknown) => {
      console.error(error);
      process.exitCode = 1;
    });
}
