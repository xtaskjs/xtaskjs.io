# xtaskjs.io

Web de documentación de [xTaskJS](https://xtaskjs.io/).

## Arranque local

Desde la raíz, usa GNU Make (WSL en Windows), Node.js 22 y pnpm 11.4.0. Los comandos Docker requieren Docker Compose v2.

```bash
make help
make install
make docker-deps
make dev
```

Para el arranque nativo, configura un `.env` local a partir de `.env.example` si lo necesitas. Asegúrate de apuntar a PostgreSQL y Redis locales y usa los proveedores de correo `json` para no enviar mensajes reales.

- `make docker-up`: construye la web en `http://127.0.0.1:3000` con correo simulado.
- `make docker-preprod`: arranca el perfil con MailHog en `http://127.0.0.1:8025`. Por defecto comparte el proyecto `xtaskjs-local` con los otros objetivos locales: usa uno u otro. Puedes elegir otro con `COMPOSE_PROJECT`.
- `make docker-config`, `make docker-status`, `make docker-logs` y `make docker-down`: valida, consulta y detén el proyecto sin borrar los volúmenes de datos. Para gestionar un stack existente, indica su mismo nombre con `COMPOSE_PROJECT`.
- Ajusta los puertos con `APP_LOCAL_PORT`, `DB_LOCAL_PORT`, `REDIS_LOCAL_PORT` y `MAILHOG_UI_LOCAL_PORT`. Si cambias el puerto de la web, indica también la `URL` al ejecutar `make health`.

## Comprobaciones y documentación

- `make check`: instalación con lockfile, TypeScript, tests y build de producción, sin desplegar. Sin Docker se omiten las pruebas HTTP que lo necesitan.
- `make test-unit`, `make test-integration` y `make test-e2e`: suites por separado.
- `make build`, `make build-production` y `make manifest`: compilación o generación local.
- `make audit` y `make health`: comprueba las dependencias de producción y `/health`, respectivamente.
- `make docs-sync WORKSPACE=../code/src`: regenera las referencias de API con el checkout del framework indicado. Revisa el diff.
- `make docs-preview ISLAND=1`: compila y sirve el piloto de la documentación CLI en el puerto 4173; sin `ISLAND=1` no activa la isla interactiva.

## Base de datos y HTTPS

`db-migrate`, `db-seed` y `db-seed-admin` requieren `CONFIRM=db`. Comprueba **qué base de datos** apunta tu entorno. `db-migrate` y `db-seed` invocan el mismo ciclo de migraciones y seeders, que también se ejecuta al arrancar la web.

```bash
make db-generate NAME=NombreDeLaMigracion CONFIRM=db
```

Revisa el SQL generado y registra la clase en `src/data-source.ts` antes de aplicarla.

`make docker-https CONFIRM=https COMPOSE_PROJECT=nombre-del-stack` es un arranque explícito para el servidor con DNS, dominio, alias, credenciales y correo configurados. Si el dominio no es `xtaskjs.io`, pásalo como `SITE_DOMAIN=tu-dominio`. Caddy escucha en los puertos públicos 80/443; la app sigue detrás del proxy en HTTP. Para un entorno existente, usa su nombre de proyecto de Compose para conservar sus volúmenes. Ningún objetivo de Make hace commit, push ni un despliegue remoto.
