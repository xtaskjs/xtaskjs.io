# xtaskjs.io

Web de documentación de [xTaskJS](https://xtaskjs.io/).

## Arranque local

Desde la raíz, usa GNU Make (WSL en Windows), Node.js 22 y pnpm 11.4.0. Los comandos Docker requieren Docker Engine 25+ y Compose v2.20.2+ para las sondas rápidas de arranque.

```bash
make help
make install
make docker-deps
make dev
```

Para el arranque nativo, configura un `.env` local a partir de `.env.example` si lo necesitas. Asegúrate de apuntar a PostgreSQL y Redis locales y usa los proveedores de correo `json` para no enviar mensajes reales.

- `make docker-up`: construye la web en `http://127.0.0.1:3000` con correo simulado y espera hasta que `/ready` responda.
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

## Disponibilidad en Docker

El build de la imagen comprueba los tipos con `pnpm run typecheck`. En el contenedor, `ts-node` solo transpila para evitar repetir esa comprobación en cada arranque. `make start` y `make dev` no cambian.

`make health` comprueba que el servidor atiende peticiones; `make ready` verifica que terminó el arranque y que las conexiones de lectura y escritura de PostgreSQL y Redis responden. `/ready` devuelve HTTP 503 mientras no esté listo y no depende de npm ni de GitHub. Compose usa esta ruta para la espera inicial de la app y de Caddy. No proporciona despliegue sin interrupciones.

## Noticias en castellano e inglés

El selector general de idioma también controla el editor y la portada. Crea la noticia en un idioma, guárdala y vuelve a la pantalla de edición de esa misma noticia. Cambia el idioma general para escribir la otra versión. Cada versión se publica por separado y la portada y Noticias muestran solo las versiones publicadas en el idioma seleccionado. Las noticias anteriores a esta función conservan su texto original y siguen visibles en ambos idiomas hasta que se guardan desde su idioma original.

La columna de traducciones se añade al ejecutar las migraciones habituales en la base de escritura. Si se usa una réplica de lectura independiente, asegúrate de que tenga el nuevo esquema antes de servir tráfico con esta versión.

## Base de datos y HTTPS

Con Docker Compose V2, si lectura y escritura comparten PostgreSQL, configura solo `POSTGRES_DB`, `POSTGRES_USER` y `POSTGRES_PASSWORD`: la conexión de lectura los hereda cuando no hay valores específicos. Si usas una réplica, configura `READ_POSTGRES_HOST` y cualquier `READ_POSTGRES_*` que difiera. Elimina las asignaciones antiguas de lectura que ya no uses; tienen prioridad. En `.env`, encierra entre comillas simples una contraseña que lleve un `$` literal. Cambiar estas variables no cambia la contraseña guardada en un volumen PostgreSQL ya inicializado.

`db-migrate`, `db-seed` y `db-seed-admin` requieren `CONFIRM=db`. Comprueba **qué base de datos** apunta tu entorno. `db-migrate` y `db-seed` invocan el mismo ciclo de migraciones y seeders, que también se ejecuta al arrancar la web.

```bash
make db-generate NAME=NombreDeLaMigracion CONFIRM=db
```

Revisa el SQL generado y registra la clase en `src/data-source.ts` antes de aplicarla.

`make docker-https CONFIRM=https COMPOSE_PROJECT=nombre-del-stack` es un arranque explícito para el servidor con DNS, dominio, alias, credenciales y correo configurados. Si el dominio no es `xtaskjs.io`, pásalo como `SITE_DOMAIN=tu-dominio`. Caddy escucha en los puertos públicos 80/443; la app sigue detrás del proxy en HTTP. Para un entorno existente, usa su nombre de proyecto de Compose para conservar sus volúmenes. Ningún objetivo de Make hace commit, push ni un despliegue remoto.
