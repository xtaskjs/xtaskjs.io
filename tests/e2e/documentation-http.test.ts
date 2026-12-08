import test from "node:test";
import assert from "node:assert/strict";
import net from "node:net";
import { execFile, spawn, type ChildProcess } from "node:child_process";
import { promisify } from "node:util";
import { SESSION_COOKIE_NAME } from "../../src/auth/domain/session";
import { AppConfig } from "../../src/shared/infrastructure/config/app-config";

const jsonwebtoken = require("jsonwebtoken") as {
  sign: (payload: Record<string, unknown>, secret: string, options?: Record<string, unknown>) => string;
};

const execFileAsync = promisify(execFile);
const { Client } = require("pg") as {
  Client: new (config: {
    host: string;
    port: number;
    database: string;
    user: string;
    password: string;
    connectionTimeoutMillis: number;
  }) => {
    connect(): Promise<void>;
    query(sql: string, values?: unknown[]): Promise<unknown>;
    end(): Promise<void>;
  };
};

const wait = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

const waitForChildExit = (
  child: ChildProcess,
): Promise<{ code: number | null; signal: NodeJS.Signals | null }> =>
  new Promise((resolve) => {
    child.once("exit", (code, signal) => {
      resolve({ code, signal });
    });
  });

const isTcpPortOpen = (host: string, port: number): Promise<boolean> =>
  new Promise((resolve) => {
    const socket = net.createConnection({ host, port });

    const finish = (value: boolean) => {
      socket.removeAllListeners();
      socket.destroy();
      resolve(value);
    };

    socket.once("connect", () => finish(true));
    socket.once("error", () => finish(false));
    socket.setTimeout(1500, () => finish(false));
  });

const findAvailablePort = async (): Promise<number> => {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      if (!address || typeof address === "string") {
        server.close();
        reject(new Error("Could not determine an available port"));
        return;
      }

      const { port } = address;
      server.close((error) => {
        if (error) {
          reject(error);
          return;
        }

        resolve(port);
      });
    });
    server.on("error", reject);
  });
};

const waitForHttpReady = async (url: string, timeoutMs = 180000): Promise<void> => {
  const start = Date.now();
  let lastStatus: number | undefined;
  let lastBody = "";

  while (Date.now() - start < timeoutMs) {
    try {
      const response = await fetch(url);
      if (response.ok) {
        return;
      }

      lastStatus = response.status;
      lastBody = (await response.text()).slice(0, 1000);
    } catch {
      // keep polling until timeout
    }

    await wait(500);
  }

  const responseDetails =
    lastStatus === undefined ? "" : ` (last status: ${lastStatus}, body: ${JSON.stringify(lastBody)})`;
  throw new Error(`Timed out waiting for HTTP readiness at ${url}${responseDetails}`);
};

const isDockerAvailable = async (): Promise<boolean> => {
  try {
    await execFileAsync("docker", ["info"]);
    return true;
  } catch {
    return false;
  }
};

type EphemeralPostgres = {
  readonly host: string;
  readonly port: number;
  readonly database: string;
  readonly username: string;
  readonly password: string;
  cleanup(): Promise<void>;
};

type EphemeralRedis = {
  readonly host: string;
  readonly port: number;
  readonly url: string;
  cleanup(): Promise<void>;
};

type RunningDocsApp = {
  readonly postgres: EphemeralPostgres;
  readonly redis: EphemeralRedis;
  readonly publicUrl: string;
  readonly output: () => string;
  readonly exited: Promise<{ code: number | null; signal: NodeJS.Signals | null }>;
  stop(): Promise<void>;
};

const startEphemeralPostgres = async (): Promise<EphemeralPostgres> => {
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const containerName = `xtaskjs-docs-e2e-${suffix}`;
  const database = `xtaskjs_e2e_${suffix.replace(/-/g, "_")}`;
  const username = "xtask";
  const password = "xtask";

  await execFileAsync("docker", [
    "run",
    "--rm",
    "-d",
    "--name",
    containerName,
    "-e",
    `POSTGRES_DB=${database}`,
    "-e",
    `POSTGRES_USER=${username}`,
    "-e",
    `POSTGRES_PASSWORD=${password}`,
    "-p",
    "127.0.0.1::5432",
    "--health-cmd",
    `pg_isready -U ${username} -d ${database}`,
    "--health-interval",
    "1s",
    "--health-timeout",
    "5s",
    "--health-retries",
    "30",
    "postgres:16-alpine",
  ]);

  try {
    const port = await waitForDockerPort(containerName);
    await waitForDockerHealth(containerName);

    return {
      host: "127.0.0.1",
      port,
      database,
      username,
      password,
      async cleanup() {
        await execFileAsync("docker", ["rm", "-f", containerName]).catch(() => undefined);
      },
    };
  } catch (error) {
    await execFileAsync("docker", ["rm", "-f", containerName]).catch(() => undefined);
    throw error;
  }
};

const waitForDockerPort = async (containerName: string, timeoutMs = 30000): Promise<number> => {
  const start = Date.now();

  while (Date.now() - start < timeoutMs) {
    try {
      const { stdout } = await execFileAsync("docker", ["port", containerName, "5432/tcp"]);
      const match = stdout.match(/:(\d+)\s*$/m);
      if (match) {
        return Number(match[1]);
      }
    } catch {
      // keep polling until timeout
    }

    await wait(250);
  }

  throw new Error(`Timed out waiting for mapped Postgres port on container ${containerName}`);
};

const startEphemeralRedis = async (): Promise<EphemeralRedis> => {
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const containerName = `xtaskjs-docs-redis-e2e-${suffix}`;

  await execFileAsync("docker", [
    "run",
    "--rm",
    "-d",
    "--name",
    containerName,
    "-p",
    "127.0.0.1::6379",
    "redis:7-alpine",
    "redis-server",
    "--save",
    "",
    "--appendonly",
    "no",
  ]);

  try {
    const port = await waitForRedisPort(containerName);
    await waitForRedisConnection("127.0.0.1", port);

    return {
      host: "127.0.0.1",
      port,
      url: `redis://127.0.0.1:${port}`,
      async cleanup() {
        await execFileAsync("docker", ["rm", "-f", containerName]).catch(() => undefined);
      },
    };
  } catch (error) {
    await execFileAsync("docker", ["rm", "-f", containerName]).catch(() => undefined);
    throw error;
  }
};

const waitForRedisPort = async (containerName: string, timeoutMs = 30000): Promise<number> => {
  const start = Date.now();

  while (Date.now() - start < timeoutMs) {
    try {
      const { stdout } = await execFileAsync("docker", ["port", containerName, "6379/tcp"]);
      const match = stdout.match(/:(\d+)\s*$/m);
      if (match) {
        return Number(match[1]);
      }
    } catch {
      // keep polling until timeout
    }

    await wait(250);
  }

  throw new Error(`Timed out waiting for mapped Redis port on container ${containerName}`);
};

const waitForRedisConnection = async (host: string, port: number, timeoutMs = 30000): Promise<void> => {
  const start = Date.now();

  while (Date.now() - start < timeoutMs) {
    if (await isTcpPortOpen(host, port)) {
      return;
    }

    await wait(250);
  }

  throw new Error(`Timed out connecting to Redis at ${host}:${port}`);
};

const waitForDockerHealth = async (containerName: string, timeoutMs = 45000): Promise<void> => {
  const start = Date.now();

  while (Date.now() - start < timeoutMs) {
    try {
      const { stdout } = await execFileAsync("docker", [
        "inspect",
        "-f",
        "{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}",
        containerName,
      ]);
      const status = stdout.trim();

      if (status === "healthy" || status === "running") {
        return;
      }

      if (status === "unhealthy" || status === "exited" || status === "dead") {
        throw new Error(`Postgres container entered status ${status}`);
      }
    } catch (error) {
      if (error instanceof Error && error.message.includes("entered status")) {
        throw error;
      }
    }

    await wait(500);
  }

  throw new Error(`Timed out waiting for Postgres health on container ${containerName}`);
};

const waitForPostgresConnection = async (
  postgres: Pick<EphemeralPostgres, "host" | "port" | "database" | "username" | "password">,
  timeoutMs = 30000,
): Promise<void> => {
  const start = Date.now();

  while (Date.now() - start < timeoutMs) {
    const client = new Client({
      host: postgres.host,
      port: postgres.port,
      database: postgres.database,
      user: postgres.username,
      password: postgres.password,
      connectionTimeoutMillis: 2000,
    });

    try {
      await client.connect();
      await client.query("select 1");
      return;
    } catch {
      await wait(500);
    } finally {
      await client.end().catch(() => undefined);
    }
  }

  throw new Error(
    `Timed out connecting to Postgres at ${postgres.host}:${postgres.port}/${postgres.database}`,
  );
};

const stopProcess = async (child: ChildProcess): Promise<void> => {
  if (child.exitCode !== null || child.signalCode !== null) {
    return;
  }

  await new Promise<void>((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) {
        return;
      }

      settled = true;
      clearTimeout(timer);
      child.removeListener("exit", finish);
      child.removeListener("close", finish);
      resolve();
    };

    const timer = setTimeout(() => {
      if (child.exitCode === null && child.signalCode === null) {
        child.kill("SIGKILL");
      }
      setTimeout(finish, 1000);
    }, 8000);

    child.once("exit", finish);
    child.once("close", finish);

    if (child.exitCode !== null || child.signalCode !== null) {
      finish();
      return;
    }

    child.kill("SIGTERM");
  });
};

const startDocsApp = async (): Promise<RunningDocsApp> => {
  const postgres = await startEphemeralPostgres();
  const redis = await startEphemeralRedis();

  try {
    await waitForPostgresConnection(postgres);

    const port = await findAvailablePort();
    const publicUrl = `http://127.0.0.1:${port}`;
    const child = spawn(
      process.execPath,
      ["--import", "tsx", "server.ts"],
      {
        cwd: process.cwd(),
        env: {
          ...process.env,
          HOST: "127.0.0.1",
          PORT: String(port),
          PUBLIC_URL: publicUrl,
          POSTGRES_HOST: postgres.host,
          POSTGRES_PORT: String(postgres.port),
          POSTGRES_DB: postgres.database,
          POSTGRES_USER: postgres.username,
          POSTGRES_PASSWORD: postgres.password,
          REDIS_URL: redis.url,
          MAIL_TRANSPORT_PROVIDER: "json",
          MAIL_NOTIFICATIONS_TRANSPORT_PROVIDER: "json",
          MAILTRAP_SMTP_USER: "",
          MAILTRAP_SMTP_PASS: "",
          MAILTRAP_SMTP_HOST: "",
          MAILTRAP_SMTP_PORT: "",
          MAILTRAP_SMTP_SECURE: "false",
          MAIL_SMTP_USER: "",
          MAIL_SMTP_PASS: "",
          MAIL_SMTP_HOST: "",
          MAIL_SMTP_PORT: "",
          MAIL_SMTP_SECURE: "false",
        },
        stdio: ["ignore", "pipe", "pipe"],
      }
    );

    let output = "";
    child.stdout.on("data", (chunk) => {
      output += String(chunk);
    });
    child.stderr.on("data", (chunk) => {
      output += String(chunk);
    });

    const childExit = waitForChildExit(child);

    return {
      postgres,
      redis,
      publicUrl,
      output: () => output,
      exited: childExit,
      async stop() {
        await stopProcess(child);
        await redis.cleanup();
        await postgres.cleanup();
      },
    } satisfies RunningDocsApp;
  } catch (error) {
    await redis.cleanup().catch(() => undefined);
    await postgres.cleanup().catch(() => undefined);
    throw error;
  }
};

const waitForDocsPage = async (app: RunningDocsApp, path: string): Promise<void> => {
  try {
    await Promise.race([
      waitForHttpReady(`${app.publicUrl}${path}`),
      app.exited.then(({ code, signal }) => {
        const startupOutput = app.output().trim();
        const details = startupOutput.length > 0 ? `\n\nStartup output:\n${startupOutput}` : "";
        throw new Error(`Application exited before HTTP readiness (code: ${code}, signal: ${signal})${details}`);
      }),
    ]);
  } catch (error) {
    const startupOutput = app.output().trim();
    const details = startupOutput.length > 0 ? `\n\nStartup output:\n${startupOutput}` : "";
    throw new Error(
      error instanceof Error ? `${error.message}${details}` : `HTTP readiness failed${details}`,
    );
  }
};

test("documentation package detail page renders generated API groups over HTTP", { timeout: 240000 }, async (t) => {
  const dockerAvailable = await isDockerAvailable();

  if (!dockerAvailable) {
    t.skip("Docker is not available for ephemeral Postgres provisioning");
    return;
  }

  const app = await startDocsApp();
  t.after(async () => {
    await app.stop();
  });

  await waitForDocsPage(app, "/documentation/packages/core");

  const readiness = await fetch(`${app.publicUrl}/ready`);
  assert.equal(readiness.status, 200);
  assert.equal(readiness.headers.get("cache-control"), "no-store");
  assert.deepEqual(await readiness.json(), { status: "ready" });

  const response = await fetch(`${app.publicUrl}/documentation/packages/core`);
  const html = await response.text();

  assert.equal(response.status, 200);
  assert.match(response.headers.get("cache-control") || "", /private/);
  assert.match(response.headers.get("vary") || "", /accept-language/i);
  assert.match(response.headers.get("vary") || "", /cookie/i);
  assert.ok(response.headers.get("etag"));
  assert.match(html, /@xtaskjs\/core/);
  assert.match(html, /Bootstrap and app/);
  assert.match(html, /CreateApplication/);
  assert.match(html, /DI and components/);
  assert.match(html, /id="package-migration"/);
  assert.ok(html.includes('href="/documentation/packages/core" aria-current="page"'));
  assert.ok(html.includes('href="#package-api"'));
  assert.ok(html.includes('rel="next"'));
  assert.ok(html.includes('class="docs-reader-sidebar-mobile"'));
  assert.match(html, /request.clientIdentity/);
  assert.match(html, /resolveHttpClientIdentity/);

  for (const [locale, title, group] of [
    ["en-US", "Before upgrading to xTaskJS 1.0.0", "Fundamentals"],
    ["es-ES", "Antes de actualizar a xTaskJS 1.0.0", "Fundamentos"],
  ]) {
    const docs = await fetch(`${app.publicUrl}/documentation`, {
      headers: { "accept-language": locale },
    });
    assert.equal(docs.status, 200);
    const docsHtml = await docs.text();
    assert.ok(docsHtml.includes('href="/documentation" aria-current="page"'));
    assert.ok(docsHtml.includes(`>${group}<`));
    assert.ok(docsHtml.includes('href="/documentation/upgrade"'));
    assert.ok(docsHtml.indexOf('id="philosophy"') < docsHtml.indexOf('id="installation"'));

    const upgrade = await fetch(`${app.publicUrl}/documentation/upgrade`, {
      headers: { "accept-language": locale },
    });
    assert.equal(upgrade.status, 200);
    const upgradeHtml = await upgrade.text();
    assert.ok(upgradeHtml.includes(title));
    assert.ok(upgradeHtml.includes("https://github.com/xtaskjs/xtask/releases/tag/release/v1.0.0"));
    assert.ok(upgradeHtml.includes("https://github.com/xtaskjs/xtask/releases/tag/release/v1.1.0"));
    assert.match(upgradeHtml, /id="release-1-1"[\s\S]*?<code>@xtaskjs\/fastify-http<\/code><\/a> v3\.0\.0/);
    assert.equal((upgradeHtml.match(/<section class="docs-prose-section" id="upgrade-/g) ?? []).length, 9);
    assert.match(upgradeHtml, /id="upgrade-fastify-http"[\s\S]*?<code>@xtaskjs\/fastify-http<\/code><\/a> · v2\.0\.0/);
    assert.ok(upgradeHtml.includes('href="/documentation/packages/fastify-http"'));
  }

  for (const path of ["/documentation/first-steps", "/documentation/controllers", "/documentation/providers", "/documentation/lifecycle"]) {
    const guide = await fetch(`${app.publicUrl}${path}`, { headers: { "accept-language": "es-ES" } });
    assert.equal(guide.status, 200, path);
    const guideHtml = await guide.text();
    assert.ok(guideHtml.includes(`href="${path}" aria-current="page"`), path);
    assert.match(guideHtml, /<figure class="docs-code">/);
  }

  const fastifyDocs = await fetch(`${app.publicUrl}/documentation/packages/fastify-http`, {
    headers: { "accept-language": "es-ES" },
  });
  assert.equal(fastifyDocs.status, 200);
  const fastifyHtml = await fastifyDocs.text();
  assert.match(fastifyHtml, /Compatibilidad y migración/);
  assert.match(fastifyHtml, /staticFiles\.urlPrefix/);
  assert.match(fastifyHtml, /trustedHtml/);
  assert.match(fastifyHtml, /sample-15-fastify_http_cache_web_app/);

  const home = await fetch(app.publicUrl, { headers: { "accept-language": "en-US" } });
  assert.equal(home.status, 200);
  assert.match(await home.text(), /href="https:\/\/github\.com\/xtaskjs\/xtask\/releases">GitHub releases/);
  const spanish = await fetch(app.publicUrl, { headers: { "accept-language": "es-ES" } });
  assert.equal(spanish.status, 200);
  assert.match(await spanish.text(), /href="https:\/\/github\.com\/xtaskjs\/xtask\/releases">Versiones en GitHub/);
  assert.doesNotMatch(app.output(), /Failed to start server:/);
});

test("documentation CLI page renders installation and command examples over HTTP", { timeout: 240000 }, async (t) => {
  const dockerAvailable = await isDockerAvailable();

  if (!dockerAvailable) {
    t.skip("Docker is not available for ephemeral Postgres provisioning");
    return;
  }

  const app = await startDocsApp();
  t.after(async () => {
    await app.stop();
  });

  await waitForDocsPage(app, "/documentation/cli");

  const response = await fetch(`${app.publicUrl}/documentation/cli`);
  const html = await response.text();

  assert.equal(response.status, 200);
  assert.match(response.headers.get("cache-control") || "", /private/);
  assert.match(response.headers.get("vary") || "", /accept-language/i);
  assert.match(response.headers.get("vary") || "", /cookie/i);
  assert.ok(response.headers.get("etag"));
  assert.match(html, /@xtaskjs\/cli/);
  assert.match(html, /npm install -g @xtaskjs\/cli/);
  assert.match(html, /Create a cache-ready application/);
  assert.match(html, /xtask create &lt;project-name&gt; \[directory\] \[options\]/);
  assert.match(html, /xtask generate resource billing --path src\/modules --crud/);
  assert.match(html, /xtask generate resource cache-entries --path src\/modules --crud --with-dto/);
  assert.match(html, /xtask cache &lt;subcommand&gt; \[options\]/);
  assert.match(html, /xtask cache http-route --method GET --path \/articles\/landing/);
  assert.match(html, /xtask add \[modules\.\.\.\] \[options\]/);
  assert.match(html, /xtask add --list core cache socket-io/);
  assert.match(html, /--package-manager &lt;manager&gt;/);
  assert.match(html, /--management-path &lt;path&gt;/);
  assert.match(html, /--with-guard/);
  assert.match(html, /does not ship a dedicated cache generator/);
  assert.doesNotMatch(app.output(), /Failed to start server:/);
});

test("registration stores communication preferences and dashboard can update newsletter subscription", { timeout: 240000 }, async (t) => {
  const dockerAvailable = await isDockerAvailable();

  if (!dockerAvailable) {
    t.skip("Docker is not available for ephemeral Postgres provisioning");
    return;
  }

  const app = await startDocsApp();
  let client:
    | {
        connect(): Promise<void>;
        query(sql: string, values?: unknown[]): Promise<unknown>;
        end(): Promise<void>;
      }
    | undefined;

  t.after(async () => {
    await client?.end().catch(() => undefined);
    await app.stop();
  });

  await waitForDocsPage(app, "/register");

  const registerResponse = await fetch(`${app.publicUrl}/register`, {
    method: "POST",
    headers: {
      "content-type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      fullName: "Casey Newsletter",
      username: "casey-newsletter",
      email: "casey@example.com",
      password: "Password123!",
      confirmPassword: "Password123!",
      receiveNewsUpdates: "on",
      newsletterSubscribed: "on",
    }),
    redirect: "manual",
  });

  assert.equal(registerResponse.status, 302);
  assert.match(registerResponse.headers.get("location") || "", /^\/verify-email\?email=casey%40example\.com&sent=1$/);

  client = new Client({
    host: app.postgres.host,
    port: app.postgres.port,
    database: app.postgres.database,
    user: app.postgres.username,
    password: app.postgres.password,
    connectionTimeoutMillis: 2000,
  });

  await client.connect();

  const insertedResult = (await client.query(
    `
      SELECT id, full_name, username, email, receive_news_updates, newsletter_subscribed
      FROM users
      WHERE email = $1
      LIMIT 1
    `,
    ["casey@example.com"],
  )) as {
    rows: Array<{
      id: number;
      full_name: string;
      username: string;
      email: string;
      receive_news_updates: boolean;
      newsletter_subscribed: boolean;
    }>;
  };

  const insertedUser = insertedResult.rows[0];
  assert.ok(insertedUser);
  assert.equal(insertedUser.receive_news_updates, true);
  assert.equal(insertedUser.newsletter_subscribed, true);

  const sessionToken = jsonwebtoken.sign(
    {
      sub: String(insertedUser.id),
      id: insertedUser.id,
      fullName: insertedUser.full_name,
      username: insertedUser.username,
      email: insertedUser.email,
      role: "user",
      roles: ["user"],
      typ: "app-session",
    },
    AppConfig.security.jwtSecret,
    {
      algorithm: "HS256",
      expiresIn: 60 * 60,
      issuer: AppConfig.security.issuer,
    },
  );

  const updateResponse = await fetch(`${app.publicUrl}/dashboard/newsletter`, {
    method: "POST",
    headers: {
      "content-type": "application/x-www-form-urlencoded",
      cookie: `${SESSION_COOKIE_NAME}=${sessionToken}`,
    },
    body: new URLSearchParams({}),
    redirect: "manual",
  });

  assert.equal(updateResponse.status, 302);
  assert.equal(updateResponse.headers.get("location"), "/dashboard?preferences=updated");

  const updatedResult = (await client.query(
    `
      SELECT receive_news_updates, newsletter_subscribed
      FROM users
      WHERE id = $1
    `,
    [insertedUser.id],
  )) as {
    rows: Array<{
      receive_news_updates: boolean;
      newsletter_subscribed: boolean;
    }>;
  };

  const updatedUser = updatedResult.rows[0];
  assert.ok(updatedUser);
  assert.equal(updatedUser.receive_news_updates, true);
  assert.equal(updatedUser.newsletter_subscribed, false);

  const dashboardResponse = await fetch(`${app.publicUrl}/dashboard?preferences=updated`, {
    headers: {
      cookie: `${SESSION_COOKIE_NAME}=${sessionToken}`,
    },
  });
  const dashboardHtml = await dashboardResponse.text();

  assert.equal(dashboardResponse.status, 200);
  assert.match(dashboardHtml, /Communication preferences/);
  assert.match(dashboardHtml, /Your newsletter preference was updated\./);
  assert.match(dashboardHtml, /Latest news updates/);
  assert.match(dashboardHtml, /Enabled/);
  assert.match(dashboardHtml, /Not subscribed/);
});

test("registration requires privacy consent before creating an account", { timeout: 240000 }, async (t) => {
  const dockerAvailable = await isDockerAvailable();

  if (!dockerAvailable) {
    t.skip("Docker is not available for ephemeral Postgres provisioning");
    return;
  }

  const app = await startDocsApp();
  t.after(async () => {
    await app.stop();
  });

  await waitForDocsPage(app, "/register");

  const registerResponse = await fetch(`${app.publicUrl}/register`, {
    method: "POST",
    headers: {
      "content-type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      fullName: "Privacy Missing",
      username: "privacy-missing",
      email: "privacy-missing@example.com",
      password: "Password123!",
      confirmPassword: "Password123!",
      receiveNewsUpdates: "on",
    }),
  });
  const html = await registerResponse.text();

  assert.equal(registerResponse.status, 400);
  assert.match(html, /You must accept the Privacy Policy to create an account\./);
  assert.match(html, /href="\/privacy"/);
});
test("admin previews, saves, edits and publishes a Markdown news item", { timeout: 240_000 }, async (t) => {
  if (!await isDockerAvailable()) {
    t.skip("Docker is not available");
    return;
  }
  const app = await startDocsApp();
  const client = new Client({
    host: app.postgres.host,
    port: app.postgres.port,
    database: app.postgres.database,
    user: app.postgres.username,
    password: app.postgres.password,
    connectionTimeoutMillis: 2000,
  });
  t.after(async () => {
    await client.end().catch(() => undefined);
    await app.stop();
  });
  await waitForDocsPage(app, "/ready");
  await client.connect();

  const { rows: [admin] } = await client.query("SELECT id FROM users WHERE role = 'admin' LIMIT 1") as {
    rows: Array<{ id: number }>;
  };
  assert.ok(admin);
  const token = jsonwebtoken.sign(
    { id: admin.id, sub: String(admin.id), typ: "app-session" },
    AppConfig.security.jwtSecret,
    { algorithm: "HS256", expiresIn: 120, issuer: AppConfig.security.issuer },
  );
  const cookie = SESSION_COOKIE_NAME + "=" + token;
  const title = "Markdown fixture for the news editor";
  const content = "## Release notes\n\nA **Markdown** body.";
  const previewPath = app.publicUrl + "/admin/news/preview";
  const request = { method: "POST", body: JSON.stringify({ content }), redirect: "manual" } as const;

  const anonymous = await fetch(previewPath, {
    ...request, headers: { "content-type": "application/json" },
  });
  assert.equal(anonymous.status, 401);

  const editor = await fetch(app.publicUrl + "/admin/news/new", {
    headers: { cookie, "accept-language": "es-ES" },
  });
  assert.equal(editor.status, 200);
  const formHtml = await editor.text();
  assert.match(formHtml, /data-news-editor/);
  assert.match(formHtml, /Importar \.md/);
  assert.match(formHtml, /Versión en castellano/);
  assert.match(formHtml, /action="\/admin\/news\?locale(?:=|&#x3D;)es-ES"/);
  assert.doesNotMatch(formHtml, /name="isPublished"[^>]*checked/);

  const preview = await fetch(previewPath, {
    ...request, headers: { cookie, "content-type": "application/json" },
  });
  assert.equal(preview.status, 200);
  assert.equal(preview.headers.get("cache-control"), "no-store");
  const { html } = await preview.json() as { html: string };
  assert.match(html, /<h2>Release notes<\/h2>/);
  assert.match(html, /<strong>Markdown<\/strong>/);

  const create = await fetch(app.publicUrl + "/admin/news", {
    method: "POST", headers: { cookie }, redirect: "manual",
    body: new URLSearchParams({ title, summary: "Short plain text summary", content }),
  });
  assert.equal(create.status, 302);
  assert.match(create.headers.get("location") || "", /message=created/);
  const draftFeed = await fetch(app.publicUrl + "/news");
  assert.doesNotMatch(await draftFeed.text(), /Markdown fixture for the news editor/);

  const { rows: [saved] } = await client.query("SELECT id, content FROM news WHERE title = $1", [title]) as {
    rows: Array<{ id: number; content: string }>;
  };
  assert.equal(saved.content, content);
  const edit = await fetch(app.publicUrl + "/admin/news/edit?id=" + saved.id, { headers: { cookie } });
  assert.equal(edit.status, 200);
  assert.match(await edit.text(), /## Release notes\s+A \*\*Markdown\*\* body\./);

  const publish = await fetch(app.publicUrl + "/admin/news/update", {
    method: "POST", headers: { cookie }, redirect: "manual",
    body: new URLSearchParams({
      id: String(saved.id), title, summary: "Short plain text summary", content, isPublished: "on",
    }),
  });
  assert.equal(publish.status, 302);
  assert.match(publish.headers.get("location") || "", /message=updated/);
  const publicFeed = await fetch(app.publicUrl + "/news");
  assert.equal(publicFeed.status, 200);
  const publicHtml = await publicFeed.text();
  assert.ok(publicHtml.includes(html), "Public feed uses the same rendered body as preview");
  assert.match(publicFeed.headers.get("vary") || "", /Accept-Language/i);

  // The general site switcher selects an empty Spanish version of the same article.
  const spanishEdit = await fetch(app.publicUrl + "/admin/news/edit?id=" + saved.id + "&locale=es-ES", {
    headers: { cookie, "accept-language": "en-US" },
  });
  assert.equal(spanishEdit.status, 200);
  const spanishForm = await spanishEdit.text();
  assert.match(spanishForm, /Versión en castellano/);
  assert.doesNotMatch(spanishForm, /## Release notes/);
  assert.match(spanishForm, /action="\/admin\/news\/update\?locale(?:=|&#x3D;)es-ES"/);

  const feed = async (locale: string, path = "/news"): Promise<string> => {
    const response = await fetch(app.publicUrl + path + "?locale=" + locale);
    assert.equal(response.status, 200);
    return response.text();
  };
  assert.doesNotMatch(await feed("es-ES"), /Markdown fixture for the news editor/);

  await client.query(
    "INSERT INTO news (slug, title, summary, content, is_published) VALUES ($1, $2, $3, $4, true)",
    ["legacy-unassigned", "Legacy article without language", "Legacy summary", "Untranslated original"],
  );
  const esTitle = "Noticia de prueba en castellano";
  const updateSpanish = async (published: boolean) => {
    const fields = new URLSearchParams({
      id: String(saved.id), title: esTitle, summary: "Resumen de la noticia", content: "## Novedades",
    });
    if (published) fields.set("isPublished", "on");
    const result = await fetch(app.publicUrl + "/admin/news/update?locale=es-ES", {
      method: "POST", headers: { cookie, "accept-language": "en-US" },
      redirect: "manual", body: fields,
    });
    assert.equal(result.status, 302);
    assert.match(result.headers.get("location") || "", /message=updated/);
  };
  await updateSpanish(true);
  for (const [locale, expected, excluded] of [
    ["es-ES", esTitle, title],
    ["en-US", title, esTitle],
    ["es-ES", esTitle, title],
  ]) {
    const localized = await feed(locale);
    assert.ok(localized.includes(expected));
    assert.ok(!localized.includes(excluded));
    assert.match(localized, /Legacy article without language/);
    const home = await feed(locale, "/");
    assert.ok(home.includes(expected));
    assert.ok(!home.includes(excluded));
  }

  await updateSpanish(false);
  assert.ok(!(await feed("es-ES")).includes(esTitle));
  assert.ok((await feed("en-US")).includes(title));

  // Click-equivalent: the global switch sets the same cookie used by later navigations.
  const languageSwitch = await fetch(app.publicUrl + "/language/switch?locale=es-ES&redirect=%2Fnews", {
    redirect: "manual",
  });
  assert.equal(languageSwitch.status, 302);
  assert.equal(languageSwitch.headers.get("location"), "/news");
  const languageCookie = languageSwitch.headers.get("set-cookie")?.split(";")[0];
  assert.equal(languageCookie, "xtask_locale=es-ES");
  const cookieFeed = await fetch(app.publicUrl + "/news", {
    headers: { cookie: languageCookie, "accept-language": "en-US" },
  });
  const cookieHtml = await cookieFeed.text();
  assert.match(cookieHtml, /<html lang="es">/);
  assert.ok(!cookieHtml.includes(title));
});
