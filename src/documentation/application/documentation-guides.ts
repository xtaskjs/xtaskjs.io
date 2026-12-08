// Long-form guides for the documentation reader.
// Prose supports a tiny inline syntax rendered by the `docsInline` Handlebars helper:
// `code`, **bold**, and [label](/internal-or-https-url).

export type GuideBlock =
  | { readonly kind: "p"; readonly text: string }
  | { readonly kind: "h3"; readonly text: string }
  | { readonly kind: "code"; readonly code: string; readonly file?: string }
  | { readonly kind: "note"; readonly tone: "hint" | "warning"; readonly text: string }
  | { readonly kind: "list"; readonly items: readonly string[]; readonly ordered?: boolean }
  | { readonly kind: "table"; readonly head: readonly string[]; readonly rows: readonly (readonly string[])[] };

export type GuideSection = {
  readonly id: string;
  readonly title: string;
  readonly blocks: readonly GuideBlock[];
};

export type DocumentationGuide = {
  readonly slug: string;
  readonly title: string;
  readonly lead: string;
  readonly sections: readonly GuideSection[];
};

export const GUIDE_SLUGS = ["introduction", "first-steps", "controllers", "providers", "lifecycle"] as const;
export type GuideSlug = (typeof GUIDE_SLUGS)[number];

const code = (...lines: string[]): string => lines.join("\n");

const snippets = {
  createProject: code("npm install -g @xtaskjs/cli", "xtask create my-api", "cd my-api"),
  manualInstall: code(
    "mkdir my-api && cd my-api",
    "npm init -y",
    "npm install @xtaskjs/core @xtaskjs/common @xtaskjs/express-http express reflect-metadata",
    "npm install -D typescript ts-node @types/node @types/express",
  ),
  tsconfig: code(
    "{",
    '  "compilerOptions": {',
    '    "target": "ES2022",',
    '    "module": "CommonJS",',
    '    "strict": true,',
    '    "esModuleInterop": true,',
    '    "experimentalDecorators": true,',
    '    "emitDecoratorMetadata": true',
    "  }",
    "}",
  ),
  tree: code(
    "my-api/",
    "├── main.ts                  # process entry point",
    "├── src/",
    "│   ├── app.ts               # CreateApplication() and adapter setup",
    "│   ├── app.config.ts        # host, port, container options",
    "│   ├── greeting.service.ts  # a provider (@Service)",
    "│   ├── home.controller.ts   # GET /",
    "│   └── health.controller.ts # GET /health",
    "├── views/                   # templates rendered with view()",
    "├── public/                  # static assets",
    "└── tests/                   # unit and integration tests",
  ),
  mainTs: code(
    'import { startStarterApplication } from "./src/app";',
    "",
    "async function main() {",
    "  await startStarterApplication();",
    "}",
    "",
    "main().catch((error) => {",
    '  console.error("Error starting the application:", error);',
    "  process.exitCode = 1;",
    "});",
  ),
  appTs: code(
    'import "reflect-metadata";',
    'import express from "express";',
    'import { CreateApplication } from "@xtaskjs/core";',
    'import { ExpressAdapter } from "@xtaskjs/express-http";',
    "",
    "export async function startStarterApplication() {",
    "  const expressApp = express();",
    "",
    "  return CreateApplication({",
    "    adapter: new ExpressAdapter(expressApp),",
    "    autoListen: true,",
    '    server: { host: "127.0.0.1", port: Number(process.env.PORT || 3000) },',
    "  });",
    "}",
  ),
  minimalMain: code(
    'import "reflect-metadata";',
    'import { CreateApplication } from "@xtaskjs/core";',
    "",
    "async function main() {",
    "  await CreateApplication({",
    '    adapter: "node-http",',
    "    autoListen: true,",
    '    server: { host: "127.0.0.1", port: 3000 },',
    "  });",
    "}",
    "",
    "main().catch(console.error);",
  ),
  run: code("npm run dev   # restarts on change (starter)", "npm start     # single run"),
  curl: code("curl http://127.0.0.1:3000/health", '# {"status":"ok","framework":"xTaskJS",...}'),
  healthController: code(
    'import { Controller, Get, Logger } from "@xtaskjs/common";',
    'import { GreetingService } from "./greeting.service";',
    "",
    '@Controller("/health")',
    "export class HealthController {",
    "  constructor(",
    "    private readonly logger: Logger,",
    "    private readonly greetingService: GreetingService,",
    "  ) {}",
    "",
    '  @Get("/")',
    "  check() {",
    '    this.logger.info("Health check endpoint called");',
    "    return this.greetingService.getHealthSnapshot();",
    "  }",
    "}",
  ),
  catsController: code(
    'import { Controller, Delete, Get, Patch, Post } from "@xtaskjs/common";',
    "",
    '@Controller("/cats")',
    "export class CatsController {",
    '  @Get("/")',
    "  findAll() {",
    '    return [{ id: "1", name: "Tom" }];',
    "  }",
    "",
    '  @Post("/")',
    "  create() {",
    "    return { created: true };",
    "  }",
    "",
    '  @Patch("/:id")',
    "  update() {",
    "    return { updated: true };",
    "  }",
    "",
    '  @Delete("/:id")',
    "  remove() {",
    "    return undefined; // 204 No Content",
    "  }",
    "}",
  ),
  params: code(
    'import { Body, Controller, Get, Param, Post, Query, Req } from "@xtaskjs/common";',
    'import { CreateCatDto } from "./create-cat.dto";',
    "",
    '@Controller("/cats")',
    "export class CatsController {",
    '  @Get("/:id")',
    '  findOne(@Param("id") id: string, @Query("expand") expand?: string) {',
    "    return { id, expand };",
    "  }",
    "",
    '  @Post("/")',
    "  create(@Body() body: CreateCatDto, @Req() req: any) {",
    "    return { body, ip: req.ip };",
    "  }",
    "}",
  ),
  dto: code(
    'import { IsInt, IsString, Min } from "class-validator";',
    "",
    "export class CreateCatDto {",
    "  @IsString()",
    "  name!: string;",
    "",
    "  @IsInt()",
    "  @Min(0)",
    "  age!: number;",
    "}",
  ),
  validationInstall: "npm install class-transformer class-validator",
  httpError: code(
    'import { Controller, Get, Param } from "@xtaskjs/common";',
    'import { HttpError } from "@xtaskjs/core";',
    'import { CatsService } from "./cats.service";',
    "",
    '@Controller("/cats")',
    "export class CatsController {",
    "  constructor(private readonly cats: CatsService) {}",
    "",
    '  @Get("/:id")',
    '  findOne(@Param("id") id: string) {',
    "    const cat = this.cats.findAll().find((entry) => entry.id === id);",
    "    if (!cat) {",
    "      throw new HttpError(404, `Cat ${id} not found`);",
    "    }",
    "    return cat;",
    "  }",
    "}",
  ),
  pipeline: code(
    'import { Body, Controller, Get, Post, UseGuards, UseMiddlewares, UsePipes } from "@xtaskjs/common";',
    'import { CreateCatDto } from "../cats/create-cat.dto";',
    "",
    "const timing = async (context: any, next: () => Promise<unknown>) => {",
    "  const started = Date.now();",
    "  await next();",
    "  console.log(`${context.method} ${context.path} ${Date.now() - started}ms`);",
    "};",
    "",
    'const adminOnly = (context: any) => context.request?.headers?.["x-role"] === "admin";',
    "",
    "const trimName = (value: any) =>",
    '  typeof value?.name === "string" ? { ...value, name: value.name.trim() } : value;',
    "",
    '@Controller("/admin/cats")',
    "@UseMiddlewares(timing)",
    "@UseGuards(adminOnly)",
    "export class AdminCatsController {",
    '  @Get("/")',
    "  list() {",
    "    return [];",
    "  }",
    "",
    '  @Post("/")',
    "  @UsePipes(trimName)",
    "  create(@Body() body: CreateCatDto) {",
    "    return body;",
    "  }",
    "}",
  ),
  view: code(
    'import { Controller, Get } from "@xtaskjs/common";',
    'import { view } from "@xtaskjs/core";',
    "",
    '@Controller("/")',
    "export class HomeController {",
    '  @Get("/")',
    "  home() {",
    '    return view("home", { title: "Hello" });',
    "  }",
    "}",
  ),
  service: code(
    'import { Service } from "@xtaskjs/core";',
    "",
    "export interface Cat {",
    "  id: string;",
    "  name: string;",
    "}",
    "",
    "@Service()",
    "export class CatsService {",
    "  private readonly cats: Cat[] = [];",
    "",
    "  create(cat: Cat) {",
    "    this.cats.push(cat);",
    "    return cat;",
    "  }",
    "",
    "  findAll() {",
    "    return this.cats;",
    "  }",
    "}",
  ),
  consumer: code(
    'import { Body, Controller, Get, Post } from "@xtaskjs/common";',
    'import { CatsService, type Cat } from "./cats.service";',
    "",
    '@Controller("/cats")',
    "export class CatsController {",
    "  constructor(private readonly catsService: CatsService) {}",
    "",
    '  @Get("/")',
    "  findAll() {",
    "    return this.catsService.findAll();",
    "  }",
    "",
    '  @Post("/")',
    "  create(@Body() cat: Cat) {",
    "    return this.catsService.create(cat);",
    "  }",
    "}",
  ),
  autowired: code(
    'import { AutoWired, Service } from "@xtaskjs/core";',
    'import { CatsService } from "./cats.service";',
    "",
    "@Service()",
    "export class ReportsService {",
    "  @AutoWired({ qualifier: CatsService.name })",
    "  private readonly cats!: CatsService;",
    "}",
  ),
  scope: code(
    'import { Component, Service } from "@xtaskjs/core";',
    "",
    '@Service({ scope: "singleton" }) // default: one shared instance',
    "export class GreetingService {}",
    "",
    '@Component({ scope: "transient", name: "clock" }) // new instance per injection',
    "export class ClockService {}",
  ),
  qualifier: code(
    'import { Qualifier, Service } from "@xtaskjs/core";',
    "",
    "@Service()",
    "export class NotificationService {",
    '  constructor(@Qualifier("clock") private readonly clock: ClockService) {}',
    "}",
  ),
  lazy: code(
    "await CreateApplication({",
    "  container: {",
    '    resolutionStrategy: "lazy", // default; use "eager" to build dependencies up front',
    "    metricsEnabled: true,",
    "  },",
    "});",
  ),
  runners: code(
    'import { ApplicationRunner, CommandLineRunner } from "@xtaskjs/common";',
    'import { Service } from "@xtaskjs/core";',
    "",
    "@Service()",
    "export class StartupTasks {",
    "  @ApplicationRunner(100)",
    "  async warmUp() {",
    '    console.log("warming caches before traffic");',
    "  }",
    "",
    "  @CommandLineRunner(0)",
    "  async report() {",
    '    console.log("command-line task");',
    "  }",
    "}",
  ),
  onEvent: code(
    'import { Logger, OnEvent } from "@xtaskjs/common";',
    'import { Service } from "@xtaskjs/core";',
    "",
    "@Service()",
    "export class LifecycleLogger {",
    "  constructor(private readonly logger: Logger) {}",
    "",
    '  @OnEvent("ready")',
    "  onReady() {",
    '    this.logger.info("application is ready to serve traffic");',
    "  }",
    "",
    '  @OnEvent("stopping", 10)',
    "  onStopping() {",
    '    this.logger.info("closing connections");',
    "  }",
    "}",
  ),
  shutdown: code(
    "const app = await CreateApplication({ autoListen: true });",
    "",
    'process.on("SIGTERM", async () => {',
    "  await app.close(); // emits stopping/stopped and releases integrations",
    "});",
  ),
};

const en: Record<GuideSlug, DocumentationGuide> = {
  introduction: {
    slug: "introduction",
    title: "Introduction",
    lead:
      "xTaskJS is a decorator-first framework for building efficient, scalable Node.js server applications in TypeScript. It gives you dependency injection, controllers, lifecycle hooks, and a catalog of official integrations, while letting you choose the HTTP platform underneath.",
    sections: [
      {
        id: "philosophy",
        title: "Philosophy",
        blocks: [
          { kind: "p", text: "Node.js makes it easy to start a server, but it leaves architecture up to you. As an application grows, wiring, configuration, and cross-cutting concerns tend to spread across the codebase." },
          { kind: "p", text: "xTaskJS gives that growth a predictable shape. You describe **what** a class is with decorators — a controller, a service, a scheduled job, a queue consumer — and the framework's kernel discovers it, builds its dependencies, and connects it to the application lifecycle. Your business code stays the same whether it runs on the built-in `node-http` server, Express, or Fastify." },
        ],
      },
      {
        id: "concepts",
        title: "Core concepts",
        blocks: [
          { kind: "p", text: "Everything in the documentation builds on four ideas. You will meet each one in the Fundamentals section:" },
          {
            kind: "table",
            head: ["Concept", "What it does", "Read more"],
            rows: [
              ["Controllers", "Map HTTP routes to methods with `@Controller()`, `@Get()`, `@Post()` and friends.", "[Controllers](/documentation/controllers)"],
              ["Providers", "Classes marked with `@Service()` that the container creates and injects for you.", "[Providers](/documentation/providers)"],
              ["Lifecycle", "Runners and `@OnEvent()` listeners that run at startup, while serving, and at shutdown.", "[Lifecycle events](/documentation/lifecycle)"],
              ["Adapters", "Swap `node-http`, Express, or Fastify without touching controllers.", "[How it works](/documentation/architecture)"],
            ],
          },
        ],
      },
      {
        id: "installation",
        title: "Installation",
        blocks: [
          { kind: "p", text: "The quickest way to start is the xTaskJS CLI. It creates a project from the official starter with controllers, a service, views, and tests already in place:" },
          { kind: "code", code: snippets.createProject, file: "terminal" },
          { kind: "note", tone: "hint", text: "You need **Node.js 20 or newer**. The [First steps](/documentation/first-steps) guide walks through the generated project file by file and also shows how to set things up by hand." },
        ],
      },
      {
        id: "ecosystem",
        title: "The ecosystem",
        blocks: [
          { kind: "p", text: "xTaskJS is developed in four public repositories:" },
          {
            kind: "list",
            items: [
              "[xtask](https://github.com/xtaskjs/xtask) — the runtime packages (`@xtaskjs/*`) and the sample applications.",
              "[xtask-cli](https://github.com/xtaskjs/xtask-cli) — the `xtask` command-line tool.",
              "[typescript-starter](https://github.com/xtaskjs/typescript-starter) — the project template used by `xtask create`.",
              "[xtaskjs.io](https://github.com/xtaskjs/xtaskjs.io) — this website.",
            ],
          },
          { kind: "p", text: "Every package is versioned on its own in npm. When a global release changes compatibility, the [upgrade guide](/documentation/upgrade) lists what to check before updating." },
        ],
      },
    ],
  },
  "first-steps": {
    slug: "first-steps",
    title: "First steps",
    lead:
      "In this guide you will create an xTaskJS application, understand what each generated file does, run it, and add your first endpoint. It takes about ten minutes.",
    sections: [
      {
        id: "prerequisites",
        title: "Prerequisites",
        blocks: [
          { kind: "p", text: "Make sure that **Node.js 20 or newer** is installed. Check it with `node -v`. The examples use npm, but pnpm, yarn, and bun work too." },
        ],
      },
      {
        id: "setup",
        title: "Create the project",
        blocks: [
          { kind: "p", text: "Install the CLI and scaffold a new project. `xtask create` downloads the official starter and installs its dependencies:" },
          { kind: "code", code: snippets.createProject, file: "terminal" },
          { kind: "note", tone: "hint", text: "Prefer another package manager? Use `xtask create my-api --package-manager pnpm`. To skip the install step, add `--skip-install`. See the [CLI reference](/documentation/cli) for every option." },
        ],
      },
      {
        id: "structure",
        title: "Project structure",
        blocks: [
          { kind: "p", text: "The starter gives you a small but complete application:" },
          { kind: "code", code: snippets.tree },
          {
            kind: "table",
            head: ["File", "Purpose"],
            rows: [
              ["`main.ts`", "The entry point. It calls the bootstrap function and sets a non-zero exit code if startup fails."],
              ["`src/app.ts`", "Creates the Express instance and calls `CreateApplication()` with the adapter, server, and container options."],
              ["`src/*.controller.ts`", "HTTP controllers. They are discovered automatically — you never register them by hand."],
              ["`src/greeting.service.ts`", "A provider that controllers receive through their constructor."],
            ],
          },
        ],
      },
      {
        id: "bootstrap",
        title: "How the application starts",
        blocks: [
          { kind: "p", text: "`main.ts` only delegates to `src/app.ts`, so tests can create the same application without opening a port:" },
          { kind: "code", code: snippets.mainTs, file: "main.ts" },
          { kind: "p", text: "`CreateApplication()` is the single bootstrap entry point. It scans your source folder for decorated classes, builds the dependency-injection container, registers routes on the chosen adapter, and — with `autoListen: true` — starts listening:" },
          { kind: "code", code: snippets.appTs, file: "src/app.ts" },
          { kind: "note", tone: "warning", text: "`import \"reflect-metadata\"` must run before any decorated class is loaded. Keep it as the first import of your bootstrap file." },
        ],
      },
      {
        id: "running",
        title: "Run the application",
        blocks: [
          { kind: "p", text: "Start the development server and call the health endpoint from another terminal:" },
          { kind: "code", code: snippets.run, file: "terminal" },
          { kind: "code", code: snippets.curl, file: "terminal" },
          { kind: "p", text: "If you get JSON back, the kernel found your controller, injected its service, and the adapter served the route." },
        ],
      },
      {
        id: "first-endpoint",
        title: "Your first endpoint",
        blocks: [
          { kind: "p", text: "This is the starter's health controller. It shows the two patterns you will use everywhere: route decorators and constructor injection." },
          { kind: "code", code: snippets.healthController, file: "src/health.controller.ts" },
          {
            kind: "list",
            ordered: true,
            items: [
              "`@Controller(\"/health\")` sets the route prefix for every method in the class.",
              "`@Get(\"/\")` maps `GET /health` to `check()`.",
              "The constructor asks for a `Logger` and a `GreetingService`; the container provides both.",
              "Returning an object sends JSON. Returning `undefined` sends `204 No Content`.",
            ],
          },
          { kind: "p", text: "Create a new file such as `src/cats.controller.ts` with your own `@Controller()`. Because the kernel scans the project, the route is available as soon as the app restarts — there is no module to update." },
        ],
      },
      {
        id: "manual-setup",
        title: "Manual setup (without the CLI)",
        blocks: [
          { kind: "p", text: "If you prefer to start from an empty folder, install the packages yourself:" },
          { kind: "code", code: snippets.manualInstall, file: "terminal" },
          { kind: "p", text: "Decorators need two compiler options:" },
          { kind: "code", code: snippets.tsconfig, file: "tsconfig.json" },
          { kind: "p", text: "The smallest possible application uses the built-in `node-http` adapter and needs no extra HTTP library:" },
          { kind: "code", code: snippets.minimalMain, file: "main.ts" },
          { kind: "p", text: "Run it with `npx ts-node main.ts`." },
        ],
      },
      {
        id: "next-steps",
        title: "Next steps",
        blocks: [
          {
            kind: "list",
            items: [
              "Learn routing, parameters, validation and errors in [Controllers](/documentation/controllers).",
              "Move business logic into [Providers](/documentation/providers) and inject them.",
              "Add packages such as [configuration](/documentation/packages/config), a [database](/documentation/packages/typeorm), or [authentication](/documentation/packages/security) when you need them.",
              "Explore complete projects in the [samples](/documentation/samples).",
            ],
          },
        ],
      },
    ],
  },
  controllers: {
    slug: "controllers",
    title: "Controllers",
    lead:
      "Controllers receive incoming requests and return responses. Each controller groups related routes, and each route is a method decorated with its HTTP verb.",
    sections: [
      {
        id: "routing",
        title: "Routing",
        blocks: [
          { kind: "p", text: "Use `@Controller()` from `@xtaskjs/common` to set a path prefix and a verb decorator on each handler. The supported verbs are `@Get()`, `@Post()`, `@Patch()` and `@Delete()`." },
          { kind: "code", code: snippets.catsController, file: "src/cats/cats.controller.ts" },
          { kind: "p", text: "This controller handles `GET /cats`, `POST /cats`, `PATCH /cats/:id` and `DELETE /cats/:id`. Path segments that start with `:` are route parameters." },
          { kind: "note", tone: "hint", text: "The CLI can generate this file for you: `xtask generate controller cats`." },
        ],
      },
      {
        id: "responses",
        title: "Responses",
        blocks: [
          { kind: "p", text: "Return a value from the handler and the framework turns it into a response:" },
          {
            kind: "table",
            head: ["Handler returns", "Response"],
            rows: [
              ["An object or array", "`200` with a JSON body."],
              ["A string or number", "`200` with that text as the body."],
              ["`undefined`", "`204 No Content`."],
              ["`view(\"name\", model)`", "A page rendered by the adapter's template engine."],
              ["A thrown `HttpError`", "Its status code and a JSON body with the message."],
            ],
          },
          { kind: "p", text: "Handlers can be `async`; the framework awaits the promise before writing the response." },
        ],
      },
      {
        id: "request-data",
        title: "Request data",
        blocks: [
          { kind: "p", text: "Parameter decorators extract data from the request so the handler only declares what it needs:" },
          { kind: "code", code: snippets.params, file: "src/cats/cats.controller.ts" },
          {
            kind: "table",
            head: ["Decorator", "Value"],
            rows: [
              ["`@Param(\"id\")` / `@Param()`", "One route parameter, or all of them as an object."],
              ["`@Query(\"key\")` / `@Query()`", "One query-string value, or the whole query object."],
              ["`@Body()`", "The parsed request body."],
              ["`@Req()` / `@Res()`", "The adapter's native request and response objects."],
            ],
          },
          { kind: "note", tone: "warning", text: "If you write to the response yourself through `@Res()`, the framework detects that headers were already sent and does not write the return value." },
        ],
      },
      {
        id: "validation",
        title: "Validating input",
        blocks: [
          { kind: "p", text: "`CreateApplication()` registers a global `ValidationPipe`. When a `@Body()`, `@Param()` or `@Query()` argument is typed with a class, the pipe converts the raw input to that class and validates it with `class-validator`." },
          { kind: "code", code: snippets.validationInstall, file: "terminal" },
          { kind: "code", code: snippets.dto, file: "src/cats/create-cat.dto.ts" },
          { kind: "p", text: "When validation fails, the request is rejected with `400 Bad Request` and the handler is not called. For schema-based validation with Zod or Valibot, see [Validation](/documentation/packages/validation)." },
        ],
      },
      {
        id: "errors",
        title: "Handling errors",
        blocks: [
          { kind: "p", text: "Throw an `HttpError` from `@xtaskjs/core` to stop a request with a specific status. `UnauthorizedError` (401) and `ForbiddenError` (403) are provided as shortcuts." },
          { kind: "code", code: snippets.httpError, file: "src/cats/cats.controller.ts" },
          { kind: "p", text: "Any error with a numeric `statusCode` property is treated the same way. Other errors become `500 Internal Server Error`." },
        ],
      },
      {
        id: "pipeline",
        title: "Guards, middlewares and pipes",
        blocks: [
          { kind: "p", text: "Cross-cutting logic is attached with decorators on the class (applies to every route) or on a single method:" },
          {
            kind: "table",
            head: ["Decorator", "Signature", "Use it to"],
            rows: [
              ["`@UseGuards()`", "`(context) => boolean`", "Allow or deny a request (authorization, feature flags)."],
              ["`@UseMiddlewares()`", "`(context, next) => …`", "Run code around the handler (logging, timing, correlation ids)."],
              ["`@UsePipes()`", "`(value, context) => value`", "Transform or validate arguments before the handler."],
            ],
          },
          { kind: "code", code: snippets.pipeline, file: "src/admin/admin-cats.controller.ts" },
          { kind: "p", text: "A guard that returns `false` stops the request. Guards, middlewares and pipes can also be objects with a `canActivate`, `use` or `transform` method. For token-based authentication with `@Authenticated()` and `@Roles()`, use the [security package](/documentation/packages/security)." },
        ],
      },
      {
        id: "views",
        title: "Rendering views",
        blocks: [
          { kind: "p", text: "Return `view(name, model)` to render a template instead of JSON. The adapter must have a template engine configured — for example `templateEngine` in [Express](/documentation/packages/express-http)." },
          { kind: "code", code: snippets.view, file: "src/home.controller.ts" },
        ],
      },
    ],
  },
  providers: {
    slug: "providers",
    title: "Providers",
    lead:
      "Providers hold your business logic: services, repositories, factories, helpers. The container creates them, shares them, and injects them wherever they are needed, so classes never build their own dependencies.",
    sections: [
      {
        id: "services",
        title: "Services",
        blocks: [
          { kind: "p", text: "Mark a class with `@Service()` from `@xtaskjs/core`. That is all the registration it needs: the kernel discovers it while scanning the project." },
          { kind: "code", code: snippets.service, file: "src/cats/cats.service.ts" },
        ],
      },
      {
        id: "injection",
        title: "Constructor injection",
        blocks: [
          { kind: "p", text: "Ask for a provider by declaring it as a constructor parameter. The container reads the parameter type and passes the right instance:" },
          { kind: "code", code: snippets.consumer, file: "src/cats/cats.controller.ts" },
          { kind: "note", tone: "warning", text: "Injection by type relies on `emitDecoratorMetadata`. Import the class as a value (`import { CatsService }`), not with `import type`, or the type information is erased." },
          { kind: "p", text: "Framework services work the same way: the starter's controllers receive a `Logger` that is automatically tagged with the class name." },
        ],
      },
      {
        id: "property-injection",
        title: "Property injection",
        blocks: [
          { kind: "p", text: "`@AutoWired()` injects into a property instead. It is useful when a constructor would become long, or for optional collaborators. `@Autowired()` is an alias." },
          { kind: "code", code: snippets.autowired, file: "src/reports/reports.service.ts" },
        ],
      },
      {
        id: "scopes",
        title: "Scopes and names",
        blocks: [
          { kind: "p", text: "Providers are **singletons** by default: one instance is shared by the whole application. Use `transient` to get a new instance for each injection, and `name` to register a provider under a specific name." },
          { kind: "code", code: snippets.scope, file: "src/shared/clock.service.ts" },
          { kind: "p", text: "When several providers share a type, choose one by name with `@Qualifier()` on a constructor parameter:" },
          { kind: "code", code: snippets.qualifier, file: "src/notifications/notification.service.ts" },
          {
            kind: "table",
            head: ["Decorator", "Use it for"],
            rows: [
              ["`@Service()`", "Business logic and application services."],
              ["`@Repository()`", "Data-access classes."],
              ["`@Component()`", "Low-level registration with explicit `scope`, `name` or condition options."],
            ],
          },
        ],
      },
      {
        id: "lazy-resolution",
        title: "Lazy resolution",
        blocks: [
          { kind: "p", text: "Constructor dependencies are injected as lightweight proxies and created on first use. Services that a request never touches are never built, which keeps startup fast as you add integrations." },
          { kind: "code", code: snippets.lazy, file: "src/app.ts" },
          { kind: "note", tone: "hint", text: "Property injection with `@AutoWired()` is always eager, so missing required dependencies are reported at startup." },
        ],
      },
    ],
  },
  lifecycle: {
    slug: "lifecycle",
    title: "Lifecycle events",
    lead:
      "An xTaskJS application goes through well-defined phases: it starts, becomes ready, serves traffic, and stops. You can run code at each phase without touching the bootstrap file.",
    sections: [
      {
        id: "phases",
        title: "Phases",
        blocks: [
          { kind: "p", text: "These are the main phases, in the order they happen:" },
          {
            kind: "table",
            head: ["Phase", "When"],
            rows: [
              ["`starting`", "`CreateApplication()` has been called."],
              ["`environmentPrepared` / `contextPrepared`", "Configuration is loaded and the container has been built."],
              ["`serverStarting` / `serverStarted`", "The adapter is opening the port / is listening."],
              ["`ready`", "Startup has finished; the application is serving requests."],
              ["`stopping` / `stopped`", "`app.close()` was called / every resource has been released."],
              ["`error`", "Startup or shutdown failed."],
            ],
          },
        ],
      },
      {
        id: "runners",
        title: "Startup runners",
        blocks: [
          { kind: "p", text: "Decorate a provider method with `@ApplicationRunner(priority)` to run it once during startup — seed data, warm caches, check external services. `@CommandLineRunner(priority)` is the same idea for command-line oriented tasks." },
          { kind: "code", code: snippets.runners, file: "src/startup/startup.tasks.ts" },
          { kind: "p", text: "The priority number orders runners relative to each other." },
        ],
      },
      {
        id: "events",
        title: "Listening to events",
        blocks: [
          { kind: "p", text: "`@OnEvent(phase, priority?)` calls a method whenever the application reaches that phase:" },
          { kind: "code", code: snippets.onEvent, file: "src/observability/lifecycle.logger.ts" },
        ],
      },
      {
        id: "shutdown",
        title: "Graceful shutdown",
        blocks: [
          { kind: "p", text: "Call `close()` on the application when the process is asked to stop. Installed integrations — database connections, queues, schedulers — release their resources in a predictable order." },
          { kind: "code", code: snippets.shutdown, file: "main.ts" },
          { kind: "p", text: "To see the full boot sequence and request pipeline, read [How it works](/documentation/architecture)." },
        ],
      },
    ],
  },
};

const es: Record<GuideSlug, DocumentationGuide> = {
  introduction: {
    slug: "introduction",
    title: "Introducción",
    lead:
      "xTaskJS es un framework basado en decoradores para crear aplicaciones de servidor Node.js eficientes y escalables con TypeScript. Te da inyección de dependencias, controladores, hooks de ciclo de vida y un catálogo de integraciones oficiales, y te deja elegir la plataforma HTTP que hay debajo.",
    sections: [
      {
        id: "philosophy",
        title: "Filosofía",
        blocks: [
          { kind: "p", text: "Con Node.js es fácil arrancar un servidor, pero la arquitectura queda en tus manos. A medida que la aplicación crece, el cableado, la configuración y la lógica transversal acaban repartidos por todo el código." },
          { kind: "p", text: "xTaskJS le da a ese crecimiento una forma predecible. Describes **qué** es cada clase con decoradores —un controlador, un servicio, una tarea programada, un consumidor de colas— y el kernel del framework la descubre, construye sus dependencias y la conecta al ciclo de vida de la aplicación. Tu código de negocio no cambia tanto si se ejecuta sobre el servidor `node-http` integrado como sobre Express o Fastify." },
        ],
      },
      {
        id: "concepts",
        title: "Conceptos clave",
        blocks: [
          { kind: "p", text: "Toda la documentación se apoya en cuatro ideas. Las verás una a una en la sección Fundamentos:" },
          {
            kind: "table",
            head: ["Concepto", "Qué hace", "Más información"],
            rows: [
              ["Controladores", "Asocian rutas HTTP a métodos con `@Controller()`, `@Get()`, `@Post()` y compañía.", "[Controladores](/documentation/controllers)"],
              ["Providers", "Clases marcadas con `@Service()` que el contenedor crea e inyecta por ti.", "[Providers](/documentation/providers)"],
              ["Ciclo de vida", "Runners y listeners `@OnEvent()` que se ejecutan al arrancar, mientras se sirve tráfico y al parar.", "[Eventos del ciclo de vida](/documentation/lifecycle)"],
              ["Adaptadores", "Cambia entre `node-http`, Express o Fastify sin tocar los controladores.", "[Cómo funciona](/documentation/architecture)"],
            ],
          },
        ],
      },
      {
        id: "installation",
        title: "Instalación",
        blocks: [
          { kind: "p", text: "La forma más rápida de empezar es la CLI de xTaskJS. Crea un proyecto a partir del starter oficial, con controladores, un servicio, vistas y tests ya preparados:" },
          { kind: "code", code: snippets.createProject, file: "terminal" },
          { kind: "note", tone: "hint", text: "Necesitas **Node.js 20 o posterior**. La guía de [Primeros pasos](/documentation/first-steps) recorre el proyecto generado fichero a fichero y explica también cómo montarlo a mano." },
        ],
      },
      {
        id: "ecosystem",
        title: "El ecosistema",
        blocks: [
          { kind: "p", text: "xTaskJS se desarrolla en cuatro repositorios públicos:" },
          {
            kind: "list",
            items: [
              "[xtask](https://github.com/xtaskjs/xtask): los paquetes de runtime (`@xtaskjs/*`) y las aplicaciones de ejemplo.",
              "[xtask-cli](https://github.com/xtaskjs/xtask-cli): la herramienta de línea de comandos `xtask`.",
              "[typescript-starter](https://github.com/xtaskjs/typescript-starter): la plantilla que usa `xtask create`.",
              "[xtaskjs.io](https://github.com/xtaskjs/xtaskjs.io): esta web.",
            ],
          },
          { kind: "p", text: "Cada paquete tiene su propia versión en npm. Cuando una versión global cambia la compatibilidad, la [guía de actualización](/documentation/upgrade) indica qué revisar antes de actualizar." },
        ],
      },
    ],
  },
  "first-steps": {
    slug: "first-steps",
    title: "Primeros pasos",
    lead:
      "En esta guía vas a crear una aplicación xTaskJS, entender para qué sirve cada fichero generado, ejecutarla y añadir tu primer endpoint. Lleva unos diez minutos.",
    sections: [
      {
        id: "prerequisites",
        title: "Requisitos previos",
        blocks: [
          { kind: "p", text: "Asegúrate de tener instalado **Node.js 20 o posterior**. Compruébalo con `node -v`. Los ejemplos usan npm, pero pnpm, yarn y bun también funcionan." },
        ],
      },
      {
        id: "setup",
        title: "Crear el proyecto",
        blocks: [
          { kind: "p", text: "Instala la CLI y genera un proyecto nuevo. `xtask create` descarga el starter oficial e instala sus dependencias:" },
          { kind: "code", code: snippets.createProject, file: "terminal" },
          { kind: "note", tone: "hint", text: "¿Prefieres otro gestor de paquetes? Usa `xtask create my-api --package-manager pnpm`. Para saltarte la instalación, añade `--skip-install`. Consulta la [referencia de la CLI](/documentation/cli) para ver todas las opciones." },
        ],
      },
      {
        id: "structure",
        title: "Estructura del proyecto",
        blocks: [
          { kind: "p", text: "El starter te da una aplicación pequeña pero completa:" },
          { kind: "code", code: snippets.tree },
          {
            kind: "table",
            head: ["Fichero", "Para qué sirve"],
            rows: [
              ["`main.ts`", "El punto de entrada. Llama a la función de arranque y devuelve un código de salida distinto de cero si el arranque falla."],
              ["`src/app.ts`", "Crea la instancia de Express y llama a `CreateApplication()` con el adaptador, el servidor y las opciones del contenedor."],
              ["`src/*.controller.ts`", "Controladores HTTP. Se descubren automáticamente: nunca hay que registrarlos a mano."],
              ["`src/greeting.service.ts`", "Un provider que los controladores reciben por constructor."],
            ],
          },
        ],
      },
      {
        id: "bootstrap",
        title: "Cómo arranca la aplicación",
        blocks: [
          { kind: "p", text: "`main.ts` solo delega en `src/app.ts`, así los tests pueden crear la misma aplicación sin abrir un puerto:" },
          { kind: "code", code: snippets.mainTs, file: "main.ts" },
          { kind: "p", text: "`CreateApplication()` es el único punto de arranque. Busca las clases decoradas en tu código, construye el contenedor de inyección de dependencias, registra las rutas en el adaptador elegido y, con `autoListen: true`, empieza a escuchar:" },
          { kind: "code", code: snippets.appTs, file: "src/app.ts" },
          { kind: "note", tone: "warning", text: "`import \"reflect-metadata\"` debe ejecutarse antes de cargar cualquier clase decorada. Mantenlo como primer import del fichero de arranque." },
        ],
      },
      {
        id: "running",
        title: "Ejecutar la aplicación",
        blocks: [
          { kind: "p", text: "Arranca el servidor de desarrollo y llama al endpoint de salud desde otra terminal:" },
          { kind: "code", code: snippets.run.replace("restarts on change (starter)", "se reinicia al guardar (starter)").replace("single run", "ejecución simple"), file: "terminal" },
          { kind: "code", code: snippets.curl, file: "terminal" },
          { kind: "p", text: "Si recibes un JSON, el kernel ha encontrado tu controlador, le ha inyectado su servicio y el adaptador ha servido la ruta." },
        ],
      },
      {
        id: "first-endpoint",
        title: "Tu primer endpoint",
        blocks: [
          { kind: "p", text: "Este es el controlador de salud del starter. Muestra los dos patrones que usarás en todas partes: decoradores de ruta e inyección por constructor." },
          { kind: "code", code: snippets.healthController, file: "src/health.controller.ts" },
          {
            kind: "list",
            ordered: true,
            items: [
              "`@Controller(\"/health\")` fija el prefijo de ruta de todos los métodos de la clase.",
              "`@Get(\"/\")` asocia `GET /health` al método `check()`.",
              "El constructor pide un `Logger` y un `GreetingService`; el contenedor proporciona ambos.",
              "Devolver un objeto envía JSON. Devolver `undefined` envía `204 No Content`.",
            ],
          },
          { kind: "p", text: "Crea un fichero nuevo, por ejemplo `src/cats.controller.ts`, con tu propio `@Controller()`. Como el kernel escanea el proyecto, la ruta estará disponible en cuanto se reinicie la aplicación: no hay ningún módulo que actualizar." },
        ],
      },
      {
        id: "manual-setup",
        title: "Montaje manual (sin la CLI)",
        blocks: [
          { kind: "p", text: "Si prefieres empezar desde una carpeta vacía, instala los paquetes tú mismo:" },
          { kind: "code", code: snippets.manualInstall, file: "terminal" },
          { kind: "p", text: "Los decoradores necesitan dos opciones del compilador:" },
          { kind: "code", code: snippets.tsconfig, file: "tsconfig.json" },
          { kind: "p", text: "La aplicación más pequeña posible usa el adaptador `node-http` integrado y no necesita ninguna librería HTTP adicional:" },
          { kind: "code", code: snippets.minimalMain, file: "main.ts" },
          { kind: "p", text: "Ejecútala con `npx ts-node main.ts`." },
        ],
      },
      {
        id: "next-steps",
        title: "Siguientes pasos",
        blocks: [
          {
            kind: "list",
            items: [
              "Aprende rutas, parámetros, validación y errores en [Controladores](/documentation/controllers).",
              "Lleva la lógica de negocio a [Providers](/documentation/providers) e inyéctalos.",
              "Añade paquetes como [configuración](/documentation/packages/config), una [base de datos](/documentation/packages/typeorm) o [autenticación](/documentation/packages/security) cuando los necesites.",
              "Explora proyectos completos en los [ejemplos](/documentation/samples).",
            ],
          },
        ],
      },
    ],
  },
  controllers: {
    slug: "controllers",
    title: "Controladores",
    lead:
      "Los controladores reciben las peticiones entrantes y devuelven respuestas. Cada controlador agrupa rutas relacionadas y cada ruta es un método decorado con su verbo HTTP.",
    sections: [
      {
        id: "routing",
        title: "Rutas",
        blocks: [
          { kind: "p", text: "Usa `@Controller()` de `@xtaskjs/common` para fijar un prefijo de ruta y un decorador de verbo en cada handler. Los verbos disponibles son `@Get()`, `@Post()`, `@Patch()` y `@Delete()`." },
          { kind: "code", code: snippets.catsController, file: "src/cats/cats.controller.ts" },
          { kind: "p", text: "Este controlador atiende `GET /cats`, `POST /cats`, `PATCH /cats/:id` y `DELETE /cats/:id`. Los segmentos que empiezan por `:` son parámetros de ruta." },
          { kind: "note", tone: "hint", text: "La CLI puede generar este fichero por ti: `xtask generate controller cats`." },
        ],
      },
      {
        id: "responses",
        title: "Respuestas",
        blocks: [
          { kind: "p", text: "Devuelve un valor desde el handler y el framework lo convierte en respuesta:" },
          {
            kind: "table",
            head: ["El handler devuelve", "Respuesta"],
            rows: [
              ["Un objeto o array", "`200` con cuerpo JSON."],
              ["Un string o número", "`200` con ese texto como cuerpo."],
              ["`undefined`", "`204 No Content`."],
              ["`view(\"nombre\", modelo)`", "Una página renderizada por el motor de plantillas del adaptador."],
              ["Lanza un `HttpError`", "Su código de estado y un cuerpo JSON con el mensaje."],
            ],
          },
          { kind: "p", text: "Los handlers pueden ser `async`: el framework espera la promesa antes de escribir la respuesta." },
        ],
      },
      {
        id: "request-data",
        title: "Datos de la petición",
        blocks: [
          { kind: "p", text: "Los decoradores de parámetro extraen datos de la petición, así el handler solo declara lo que necesita:" },
          { kind: "code", code: snippets.params, file: "src/cats/cats.controller.ts" },
          {
            kind: "table",
            head: ["Decorador", "Valor"],
            rows: [
              ["`@Param(\"id\")` / `@Param()`", "Un parámetro de ruta, o todos como objeto."],
              ["`@Query(\"key\")` / `@Query()`", "Un valor de la query string, o el objeto completo."],
              ["`@Body()`", "El cuerpo de la petición ya parseado."],
              ["`@Req()` / `@Res()`", "Los objetos nativos de petición y respuesta del adaptador."],
            ],
          },
          { kind: "note", tone: "warning", text: "Si escribes tú la respuesta a través de `@Res()`, el framework detecta que las cabeceras ya se enviaron y no escribe el valor devuelto." },
        ],
      },
      {
        id: "validation",
        title: "Validar la entrada",
        blocks: [
          { kind: "p", text: "`CreateApplication()` registra un `ValidationPipe` global. Cuando un argumento `@Body()`, `@Param()` o `@Query()` está tipado con una clase, el pipe convierte la entrada a esa clase y la valida con `class-validator`." },
          { kind: "code", code: snippets.validationInstall, file: "terminal" },
          { kind: "code", code: snippets.dto, file: "src/cats/create-cat.dto.ts" },
          { kind: "p", text: "Si la validación falla, la petición se rechaza con `400 Bad Request` y el handler no se ejecuta. Para validar con esquemas de Zod o Valibot, consulta [Validación](/documentation/packages/validation)." },
        ],
      },
      {
        id: "errors",
        title: "Gestión de errores",
        blocks: [
          { kind: "p", text: "Lanza un `HttpError` de `@xtaskjs/core` para cortar una petición con un estado concreto. `UnauthorizedError` (401) y `ForbiddenError` (403) están disponibles como atajos." },
          { kind: "code", code: snippets.httpError, file: "src/cats/cats.controller.ts" },
          { kind: "p", text: "Cualquier error con una propiedad numérica `statusCode` se trata igual. El resto de errores se convierten en `500 Internal Server Error`." },
        ],
      },
      {
        id: "pipeline",
        title: "Guards, middlewares y pipes",
        blocks: [
          { kind: "p", text: "La lógica transversal se añade con decoradores en la clase (afecta a todas sus rutas) o en un método concreto:" },
          {
            kind: "table",
            head: ["Decorador", "Firma", "Úsalo para"],
            rows: [
              ["`@UseGuards()`", "`(context) => boolean`", "Permitir o denegar una petición (autorización, feature flags)."],
              ["`@UseMiddlewares()`", "`(context, next) => …`", "Ejecutar código alrededor del handler (logs, tiempos, ids de correlación)."],
              ["`@UsePipes()`", "`(value, context) => value`", "Transformar o validar argumentos antes del handler."],
            ],
          },
          { kind: "code", code: snippets.pipeline, file: "src/admin/admin-cats.controller.ts" },
          { kind: "p", text: "Un guard que devuelve `false` detiene la petición. Guards, middlewares y pipes también pueden ser objetos con un método `canActivate`, `use` o `transform`. Para autenticación por token con `@Authenticated()` y `@Roles()`, usa el [paquete de seguridad](/documentation/packages/security)." },
        ],
      },
      {
        id: "views",
        title: "Renderizar vistas",
        blocks: [
          { kind: "p", text: "Devuelve `view(nombre, modelo)` para renderizar una plantilla en lugar de JSON. El adaptador debe tener un motor de plantillas configurado, por ejemplo `templateEngine` en [Express](/documentation/packages/express-http)." },
          { kind: "code", code: snippets.view, file: "src/home.controller.ts" },
        ],
      },
    ],
  },
  providers: {
    slug: "providers",
    title: "Providers",
    lead:
      "Los providers contienen tu lógica de negocio: servicios, repositorios, factorías, utilidades. El contenedor los crea, los comparte y los inyecta allí donde hacen falta, así ninguna clase construye sus propias dependencias.",
    sections: [
      {
        id: "services",
        title: "Servicios",
        blocks: [
          { kind: "p", text: "Marca una clase con `@Service()` de `@xtaskjs/core`. No hace falta registrarla en ningún otro sitio: el kernel la descubre al escanear el proyecto." },
          { kind: "code", code: snippets.service, file: "src/cats/cats.service.ts" },
        ],
      },
      {
        id: "injection",
        title: "Inyección por constructor",
        blocks: [
          { kind: "p", text: "Pide un provider declarándolo como parámetro del constructor. El contenedor lee el tipo del parámetro y pasa la instancia correcta:" },
          { kind: "code", code: snippets.consumer, file: "src/cats/cats.controller.ts" },
          { kind: "note", tone: "warning", text: "La inyección por tipo depende de `emitDecoratorMetadata`. Importa la clase como valor (`import { CatsService }`), no con `import type`, o se perderá la información de tipo." },
          { kind: "p", text: "Los servicios del framework funcionan igual: los controladores del starter reciben un `Logger` que se etiqueta automáticamente con el nombre de la clase." },
        ],
      },
      {
        id: "property-injection",
        title: "Inyección en propiedades",
        blocks: [
          { kind: "p", text: "`@AutoWired()` inyecta en una propiedad. Es útil cuando el constructor se haría demasiado largo o para colaboradores opcionales. `@Autowired()` es un alias." },
          { kind: "code", code: snippets.autowired, file: "src/reports/reports.service.ts" },
        ],
      },
      {
        id: "scopes",
        title: "Ámbitos y nombres",
        blocks: [
          { kind: "p", text: "Los providers son **singleton** por defecto: toda la aplicación comparte una única instancia. Usa `transient` para obtener una instancia nueva en cada inyección y `name` para registrar un provider con un nombre concreto." },
          { kind: "code", code: snippets.scope.replace("default: one shared instance", "por defecto: una instancia compartida").replace("new instance per injection", "una instancia nueva por inyección"), file: "src/shared/clock.service.ts" },
          { kind: "p", text: "Si varios providers comparten tipo, elige uno por nombre con `@Qualifier()` en el parámetro del constructor:" },
          { kind: "code", code: snippets.qualifier, file: "src/notifications/notification.service.ts" },
          {
            kind: "table",
            head: ["Decorador", "Úsalo para"],
            rows: [
              ["`@Service()`", "Lógica de negocio y servicios de aplicación."],
              ["`@Repository()`", "Clases de acceso a datos."],
              ["`@Component()`", "Registro de bajo nivel con opciones explícitas de `scope`, `name` o condición."],
            ],
          },
        ],
      },
      {
        id: "lazy-resolution",
        title: "Resolución diferida",
        blocks: [
          { kind: "p", text: "Las dependencias del constructor se inyectan como proxies ligeros y se crean en el primer uso. Los servicios que una petición no toca nunca se construyen, lo que mantiene rápido el arranque aunque añadas integraciones." },
          { kind: "code", code: snippets.lazy.replace('default; use "eager" to build dependencies up front', 'por defecto; "eager" construye todo al arrancar'), file: "src/app.ts" },
          { kind: "note", tone: "hint", text: "La inyección en propiedades con `@AutoWired()` siempre es inmediata, así las dependencias obligatorias que falten se detectan al arrancar." },
        ],
      },
    ],
  },
  lifecycle: {
    slug: "lifecycle",
    title: "Eventos del ciclo de vida",
    lead:
      "Una aplicación xTaskJS pasa por fases bien definidas: arranca, queda lista, sirve tráfico y se detiene. Puedes ejecutar código en cada fase sin tocar el fichero de arranque.",
    sections: [
      {
        id: "phases",
        title: "Fases",
        blocks: [
          { kind: "p", text: "Estas son las fases principales, en el orden en que ocurren:" },
          {
            kind: "table",
            head: ["Fase", "Cuándo"],
            rows: [
              ["`starting`", "Se ha llamado a `CreateApplication()`."],
              ["`environmentPrepared` / `contextPrepared`", "La configuración está cargada y el contenedor construido."],
              ["`serverStarting` / `serverStarted`", "El adaptador está abriendo el puerto / ya escucha."],
              ["`ready`", "El arranque ha terminado; la aplicación sirve peticiones."],
              ["`stopping` / `stopped`", "Se ha llamado a `app.close()` / se han liberado todos los recursos."],
              ["`error`", "El arranque o la parada han fallado."],
            ],
          },
        ],
      },
      {
        id: "runners",
        title: "Runners de arranque",
        blocks: [
          { kind: "p", text: "Decora un método de un provider con `@ApplicationRunner(prioridad)` para ejecutarlo una vez durante el arranque: cargar datos iniciales, calentar cachés, comprobar servicios externos. `@CommandLineRunner(prioridad)` es la misma idea para tareas de línea de comandos." },
          { kind: "code", code: snippets.runners, file: "src/startup/startup.tasks.ts" },
          { kind: "p", text: "El número de prioridad ordena los runners entre sí." },
        ],
      },
      {
        id: "events",
        title: "Escuchar eventos",
        blocks: [
          { kind: "p", text: "`@OnEvent(fase, prioridad?)` llama a un método cada vez que la aplicación llega a esa fase:" },
          { kind: "code", code: snippets.onEvent, file: "src/observability/lifecycle.logger.ts" },
        ],
      },
      {
        id: "shutdown",
        title: "Parada ordenada",
        blocks: [
          { kind: "p", text: "Llama a `close()` sobre la aplicación cuando el proceso reciba la orden de parar. Las integraciones instaladas (conexiones a base de datos, colas, planificadores) liberan sus recursos en un orden predecible." },
          { kind: "code", code: snippets.shutdown.replace("emits stopping/stopped and releases integrations", "emite stopping/stopped y libera las integraciones"), file: "main.ts" },
          { kind: "p", text: "Para ver la secuencia de arranque completa y el recorrido de una petición, lee [Cómo funciona](/documentation/architecture)." },
        ],
      },
    ],
  },
};

const isSpanish = (locale: string): boolean => /^es(?:-|$)/i.test(locale);

export const isGuideSlug = (value: string): value is GuideSlug =>
  (GUIDE_SLUGS as readonly string[]).includes(value);

export const getDocumentationGuide = (locale: string, slug: GuideSlug): DocumentationGuide =>
  (isSpanish(locale) ? es : en)[slug];
