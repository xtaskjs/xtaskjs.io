import { AutoWired, Service } from "@xtaskjs/core";
import type { Request, Response } from "express";
import { Controller, Get } from "@xtaskjs/common";
import { InjectQueryBus, QueryBus } from "@xtaskjs/cqrs";
import { view } from "@xtaskjs/express-http";
import { GetAllPublishedNewsQuery, GetLatestPublishedNewsQuery } from "../../application/cqrs/news.messages";
import { toNewsViewModel } from "../../../shared/infrastructure/http/view-helpers";
import { SessionViewService } from "../../../auth/application/session-view.service";
import { NpmPackageCatalogService } from "../../../packages/application/npm-package-catalog.service";
import { resolveNewsLocale, type News } from "../../domain/news";
import { FRAMEWORK_RELEASES_URL, GitHubReleaseService } from "../../../packages/application/github-release.service";

@Service()
@Controller()
export class PublicSiteController {
  @InjectQueryBus()
  private readonly queryBus!: QueryBus;

  @AutoWired({ qualifier: SessionViewService.name })
  private readonly sessionViewService!: SessionViewService;

  @AutoWired({ qualifier: NpmPackageCatalogService.name })
  private readonly npmPackageCatalogService!: NpmPackageCatalogService;

  @AutoWired({ qualifier: GitHubReleaseService.name })
  private readonly githubReleaseService!: GitHubReleaseService;

  @Get("/")
  async home(req: Request, res: Response): Promise<ReturnType<typeof view>> {
    res.vary("Accept-Language").vary("Cookie");
    const [latestNews, projectPackages, frameworkReleaseVersion, viewer] = await Promise.all([
      this.queryBus.execute<News[]>(new GetLatestPublishedNewsQuery(3, resolveNewsLocale(res.locals.currentLocale))),
      this.npmPackageCatalogService.listPublishedPackages(),
      this.githubReleaseService.latestVersion(),
      this.sessionViewService.getViewer(req, res),
    ]);

    return view("home", {
      titleKey: "site.home.metaTitle",
      viewer,
      projectPackages,
      frameworkReleaseVersion,
      frameworkReleasesUrl: FRAMEWORK_RELEASES_URL,
      latestNews: latestNews.map((entry) => toNewsViewModel(entry)),
    });
  }

  @Get("/news")
  async news(req: Request, res: Response): Promise<ReturnType<typeof view>> {
    res.vary("Accept-Language").vary("Cookie");
    const allNews = await this.queryBus.execute<News[]>(new GetAllPublishedNewsQuery(resolveNewsLocale(res.locals.currentLocale)));

    return view("news", {
      titleKey: "site.news.metaTitle",
      viewer: await this.sessionViewService.getViewer(req, res),
      news: allNews.map((entry) => toNewsViewModel(entry)),
    });
  }

  @Get("/privacy")
  async privacy(req: Request, res: Response): Promise<ReturnType<typeof view>> {
    return view("privacy", {
      titleKey: "site.privacy.metaTitle",
      viewer: await this.sessionViewService.getViewer(req, res),
    });
  }

  @Get("/health")
  health(): { status: string } {
    return { status: "ok" };
  }
}