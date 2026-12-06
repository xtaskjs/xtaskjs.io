#!/usr/bin/env bash
set -euo pipefail

site=$PWD
work=$(realpath "$1")
if [ -e .env ] || [ -e .local.env ]; then
  echo 'Run from a clean archive without local environment files.' >&2
  exit 1
fi
astro="$work/astro"
: "${PLAYWRIGHT_DIR:?Path to installed playwright-core is required}"
export PLAYWRIGHT_DIR
# Mirror pnpm script resolution for the site's existing transitive Handlebars import.
export NODE_PATH="$site/node_modules/.pnpm/node_modules"
if [ -n "${CHROMIUM:-}" ]; then export CHROMIUM; fi

node "$site/bench/prepare-cli-astro.cjs" "$site/dist/cli-pilot" "$astro"
# ASTRO_NODE can point to a compatible Node binary if the app uses an older Node.
(cd "$astro"; ASTRO_TELEMETRY_DISABLED=1 "${ASTRO_NODE:-node}" node_modules/.bin/astro build)
test -s "$astro/dist/documentation/cli/es-ES/index.html"

suffix="cli-bench-$$"
pg=
redis=
ssr_pid=
pilot_pid=
astro_pid=
cleanup() {
  for pid in "$ssr_pid" "$pilot_pid" "$astro_pid"; do
    if [ -n "$pid" ]; then kill "$pid" 2>/dev/null || true; fi
  done
  for container in "$redis" "$pg"; do
    if [ -n "$container" ]; then docker stop "$container" >/dev/null 2>&1 || true; fi
  done
}
trap cleanup EXIT
pg=$(docker run --rm -d --name "$suffix-pg" -e POSTGRES_DB=xtaskbench -e POSTGRES_USER=xtask -e POSTGRES_PASSWORD=xtaskbench -p 127.0.0.1::5432 postgres:16-alpine)
redis=$(docker run --rm -d --name "$suffix-redis" -p 127.0.0.1::6379 redis:7-alpine redis-server --save "" --appendonly no)
pg_port=$(docker port "$pg" 5432/tcp | sed 's/.*://')
redis_port=$(docker port "$redis" 6379/tcp | sed 's/.*://')
for attempt in $(seq 1 50); do
  if docker exec "$pg" pg_isready -h 127.0.0.1 -U xtask -d xtaskbench >/dev/null; then break; fi
  sleep .3
done
docker exec "$pg" pg_isready -h 127.0.0.1 -U xtask -d xtaskbench
docker exec "$redis" redis-cli ping
port=$(node -e 'const s=require("node:net").createServer().listen(0,"127.0.0.1",()=>{ console.log(s.address().port);s.close() })')
ssr_url="http://127.0.0.1:$port/documentation/cli"
env -i PATH="$PATH" HOME="$HOME" NODE_PATH="$NODE_PATH" HOST=127.0.0.1 PORT="$port" PUBLIC_URL="http://127.0.0.1:$port" SSL_ENABLED=false NODE_ENV=production \
  POSTGRES_HOST=127.0.0.1 POSTGRES_PORT="$pg_port" POSTGRES_DB=xtaskbench POSTGRES_USER=xtask POSTGRES_PASSWORD=xtaskbench \
  REDIS_URL="redis://127.0.0.1:$redis_port" MAIL_TRANSPORT_PROVIDER=json MAIL_NOTIFICATIONS_TRANSPORT_PROVIDER=json \
  node --import tsx server.ts > "$work/ssr.log" 2>&1 &
ssr_pid=$!

# Exec Node in the background so that cleanup stops the actual listener.
node --import tsx -e 'require("./scripts/preview-cli-pilot").createCliPilotPreview(process.argv[1]).then(app=>{ const s=app.listen(0,"127.0.0.1",()=>console.log(s.address().port)); })' "$site/dist/cli-pilot" > "$work/pilot.port" 2>"$work/pilot.log" &
pilot_pid=$!
node --import tsx -e 'require("./scripts/preview-cli-pilot").createCliPilotPreview(process.argv[1]).then(app=>{ const s=app.listen(0,"127.0.0.1",()=>console.log(s.address().port)); })' "$astro/dist" > "$work/astro.port" 2>"$work/astro.log" &
astro_pid=$!
for attempt in $(seq 1 60); do
  if [ -s "$work/pilot.port" ] && [ -s "$work/astro.port" ] &&
      curl -sf -H 'Accept-Language: es-ES' "$ssr_url" > "$work/ssr-ready.html" &&
      grep -q '<html lang="es">' "$work/ssr-ready.html"; then break; fi
  if ! kill -0 "$ssr_pid" 2>/dev/null; then tail -60 "$work/ssr.log"; exit 1; fi
  sleep 1
done
grep -q '<html lang="es">' "$work/ssr-ready.html" || { tail -60 "$work/ssr.log"; exit 1; }
pilot_url="http://127.0.0.1:$(tail -1 "$work/pilot.port")/documentation/cli/es-ES/"
astro_url="http://127.0.0.1:$(tail -1 "$work/astro.port")/documentation/cli/es-ES/"
for url in "$ssr_url" "$pilot_url" "$astro_url"; do
  curl -fsS -H 'Accept-Language: es-ES' -D - -o /dev/null "$url" | grep -Ei 'HTTP/|Cache-Control|Vary'
done
node "$site/bench/measure-cli.cjs" "$ssr_url" "$pilot_url" "$astro_url" "$work/samples.json"

