const http = require("node:http");
const https = require("node:https");

const tls = process.env.SSL_ENABLED === "true";
const request = (tls ? https : http).get({
  hostname: "127.0.0.1",
  port: Number(process.env.PORT || 3000),
  path: "/ready",
  signal: AbortSignal.timeout(1_750),
  // Only for this loopback TLS probe: the configured cert names the public host.
  ...(tls ? { rejectUnauthorized: false } : {}),
}, (response) => {
  response.resume();
  process.exitCode = response.statusCode === 200 ? 0 : 1;
});
request.on("error", () => { process.exitCode = 1; });
