# GNU Make from WSL/Linux or macOS. Run at the repository root.
.DEFAULT_GOAL := help

PNPM ?= pnpm
COMPOSE ?= docker compose
export COMPOSE_PROJECT ?= xtaskjs-local
export URL ?= http://127.0.0.1:3000
export WORKSPACE ?=
export NAME ?=
export CONFIRM ?=
export ISLAND ?= 0
export SITE_DOMAIN ?= xtaskjs.io
export APP_LOCAL_PORT ?= 3000
export DB_LOCAL_PORT ?= 5432
export REDIS_LOCAL_PORT ?= 6379
export MAILHOG_UI_LOCAL_PORT ?= 8025

compose = $(COMPOSE) -p "$$COMPOSE_PROJECT"
db_bind = POSTGRES_PORT_MAPPING="127.0.0.1:$$DB_LOCAL_PORT:5432" REDIS_PORT_MAPPING="127.0.0.1:$$REDIS_LOCAL_PORT:6379"
app_bind = APP_PORT_MAPPING="127.0.0.1:$$APP_LOCAL_PORT:3000" PUBLIC_URL="http://127.0.0.1:$$APP_LOCAL_PORT" SSL_ENABLED=false
confirm_db = [ "$$CONFIRM" = db ] || { echo "Verify the database in .env or your environment, then pass CONFIRM=db." >&2; exit 1; }

.PHONY: help

help: ## Show this help without starting services.
	@printf '\n%s\n' 'xtaskjs.io | GNU Make, Node.js 22, pnpm 11.4.0'
	@awk '/^##@ / {print "\n" substr($$0, 5); next} /^[a-z][a-z-]+:.*## / {split($$0,a,":.*## "); printf "  %-20s %s\n",a[1],a[2]}' Makefile

##@ Development and checks

.PHONY: doctor install dev start manifest build build-production typecheck test test-unit test-integration test-e2e audit check health ready

doctor: ## Check Node.js and the pinned pnpm version.
	@node -e 'if (process.versions.node.split(".")[0] !== "22") { console.error("Use Node.js 22."); process.exit(1); }'
	@test "$$($(PNPM) --version)" = "$$(node -p 'require("./package.json").packageManager.split("@").at(-1)')" || { echo "Use the pnpm version pinned in package.json." >&2; exit 1; }
	@printf 'Node.js %s, pnpm %s\n' "$$(node --version)" "$$($(PNPM) --version)"

install: doctor ## Install dependencies without changing the lockfile.
	@$(PNPM) install --frozen-lockfile

dev: ## Start the native dev server with reload; needs PostgreSQL and Redis.
	@$(PNPM) run dev

start: ## Start the app with your environment; needs PostgreSQL and Redis.
	@$(PNPM) start

manifest: ## Generate the xTaskJS startup manifest.
	@$(PNPM) run prebuild:manifest:app

build: ## Generate the manifest and compile TypeScript.
	@$(PNPM) run build

build-production: ## Run the production build without deploying.
	@$(PNPM) run build:production

typecheck: ## Check TypeScript without generating output.
	@$(PNPM) run typecheck

test: ## Run unit, integration and E2E tests.
	@$(PNPM) test

test-unit: ## Run only the unit tests.
	@$(PNPM) run test:unit

test-integration: ## Run only integration tests.
	@$(PNPM) run test:integration

test-e2e: ## Run E2E tests; the HTTP suite uses temporary Docker services.
	@$(PNPM) run test:e2e

audit: ## Check production dependencies for high and critical vulnerabilities.
	@$(PNPM) audit --prod --audit-level high

check: ## Run frozen install, typecheck, all tests and the production build.
	@$(MAKE) --no-print-directory install
	@$(MAKE) --no-print-directory typecheck
	@$(MAKE) --no-print-directory test
	@$(MAKE) --no-print-directory build-production

health: ## Check /health against URL (default: http://127.0.0.1:3000).
	@curl --fail --silent --show-error --max-time 8 -- "$${URL%/}/health"
	@printf '\n'

ready: ## Check actual app readiness (default: http://127.0.0.1:3000).
	@curl --fail --silent --show-error --max-time 8 -- "$${URL%/}/ready"
	@printf '\n'

##@ Documentation

.PHONY: docs-sync docs-pilot docs-preview

docs-sync: ## Regenerate package API docs from WORKSPACE=/path/to/xtask.
	@test -n "$$WORKSPACE" && test -d "$$WORKSPACE/packages/core/src" || { echo "Pass WORKSPACE=/path/to/xtask (must contain packages/core/src)." >&2; exit 1; }
	@$(PNPM) run docs:sync-package-apis "$$WORKSPACE"

docs-pilot: ## Build the static CLI documentation pilot; use ISLAND=1 to enable the demo.
	@set --; if [ "$$ISLAND" = 1 ]; then set -- --island; fi; $(PNPM) run docs:build-cli-pilot "$$@"

docs-preview: ## Build and serve the CLI pilot on 127.0.0.1:4173; supports ISLAND=1.
	@$(MAKE) --no-print-directory docs-pilot
	@set --; if [ "$$ISLAND" = 1 ]; then set -- --island; fi; $(PNPM) run docs:preview-cli-pilot "$$@"

##@ Docker Compose

.PHONY: docker-config docker-deps docker-up docker-preprod docker-https docker-status docker-logs docker-down

docker-config: ## Validate the Compose file and profiles without printing secrets.
	@$(compose) --profile preprod --profile https config --quiet

docker-deps: ## Start only PostgreSQL and Redis on loopback for make dev.
	@$(db_bind) $(compose) up -d --wait db redis

docker-up: ## Build and start the local HTTP stack on loopback; email is simulated.
	@$(db_bind) $(app_bind) NODE_ENV=development MAIL_PREPROD_SANDBOX=false MAIL_TRANSPORT_PROVIDER=json MAIL_NOTIFICATIONS_TRANSPORT_PROVIDER=json $(compose) up -d --build --wait app

docker-preprod: ## Start local preproduction with MailHog, not external email.
	@$(db_bind) $(app_bind) NODE_ENV=preproduction MAIL_PREPROD_SANDBOX=true MAIL_PREPROD_SMTP_HOST=mailhog MAIL_PREPROD_SMTP_PORT=1025 MAIL_PREPROD_SMTP_SECURE=false MAILHOG_SMTP_MAPPING=127.0.0.1::1025 MAILHOG_UI_MAPPING="127.0.0.1:$$MAILHOG_UI_LOCAL_PORT:8025" $(compose) --profile preprod up -d --build --wait app mailhog

docker-https: ## Start Caddy on public ports 80/443; explicitly requires CONFIRM=https.
	@[ "$$CONFIRM" = https ] && [ "$$COMPOSE_PROJECT" != xtaskjs-local ] || { echo "Pass CONFIRM=https and the intended server COMPOSE_PROJECT." >&2; exit 1; }
	@$(db_bind) APP_PORT_MAPPING="127.0.0.1:$$APP_LOCAL_PORT:3000" PUBLIC_URL="https://$$SITE_DOMAIN" NODE_ENV=production SSL_ENABLED=false MAIL_PREPROD_SANDBOX=false $(compose) --profile https up -d --build app caddy

docker-status: ## Show the containers for the selected COMPOSE_PROJECT.
	@$(compose) --profile preprod --profile https ps

docker-logs: ## Follow app logs for the selected COMPOSE_PROJECT.
	@$(compose) --profile preprod --profile https logs --tail 100 -f app

docker-down: ## Stop the selected Compose project without removing data volumes.
	@$(compose) --profile preprod --profile https down

##@ Database

.PHONY: db-migrate db-seed db-seed-admin db-generate

db-migrate: ## Run migrations and configured seeders; requires CONFIRM=db.
	@$(confirm_db)
	@$(PNPM) run migration:run

db-seed: ## Run configured migrations and seeders; requires CONFIRM=db.
	@$(confirm_db)
	@$(PNPM) run seeder:run

db-seed-admin: ## Run only the configured admin seeder; requires CONFIRM=db.
	@$(confirm_db)
	@$(PNPM) run seed:admin

db-generate: ## Generate a migration from the schema; requires NAME and CONFIRM=db.
	@$(confirm_db)
	@case "$$NAME" in ""|[!A-Za-z]*|*[!A-Za-z0-9_]*) echo "Pass NAME=YourMigrationName." >&2; exit 1;; esac
	@$(PNPM) run migration:generate "src/migrations/$$NAME"
