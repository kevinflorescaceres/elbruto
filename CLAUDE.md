# CLAUDE.md — Camorra

El plan completo está en `plan.md`. Se trabaja **una fase a la vez** (sección 10) y no se
avanza sin cumplir el criterio de "Listo cuando". La sección 11 (contenido original) no es
negociable.

## Comandos

| Comando                  | Qué hace                                         |
| ------------------------ | ------------------------------------------------ |
| `pnpm dev`               | Levanta server (:3000) y web (:5173) en paralelo |
| `pnpm test`              | Vitest sobre `packages/*` y `apps/server`        |
| `pnpm typecheck`         | `tsc --noEmit` en cada paquete                   |
| `pnpm lint`              | ESLint en todo el repo                           |
| `pnpm format`            | Prettier --write                                 |
| `pnpm db:up` / `db:down` | PostgreSQL 16 en Docker                          |

`pnpm` se activa con `corepack enable pnpm` (Node 22 lo trae; no hay instalación global).

## Base de datos (local)

El `.env` de la raiz (ignorado por git) manda sobre los valores por defecto, y la shell
manda sobre el `.env`. Lo leen los scripts del servidor, vitest, playwright y Prisma.
Lo propio de cada maquina (roles, instancias compartidas) va en `CLAUDE.local.md`, ignorado por git.

Hay dos caminos y ambos valen:

- **Docker** (`pnpm db:up`): `docker-compose.yml` levanta PostgreSQL 16 y crea
  `camorra` y `camorra_test`. Es lo que usa CI.
- **PostgreSQL nativo**: con un rol `camorra` (clave `camorra`) dueño de `camorra` y
  `camorra_test`. Si la instancia es compartida, no tocar nada fuera de `camorra*`.

Los tests de integracion corren contra `camorra_test` y truncan las tablas entre
tests, asi que nunca pisan la base de desarrollo.

## Frontend

- `src/api.ts` es el unico sitio que habla con el servidor, y **valida cada respuesta**
  con los esquemas de `shared`. No hacer `fetch` suelto desde un componente.
- Los nombres de armas, mañas y bichos salen de `@camorra/engine` (`getWeapon`,
  `getSkill`, `getPet`). No duplicar tablas de nombres en la web.
- `src/fightLines.ts` es puro y no depende de React: convierte el log en lineas de
  texto. La Fase 4 reutiliza ese mismo recorrido para la linea de tiempo de PixiJS.
- **Página nueva = ruta en dos sitios.** Cada `<Route>` de `src/main.tsx` necesita su patrón en `RUTAS`
  (`apps/server/src/web.ts`). Sin él la página se pinta igual, pero el servidor responde 404 y la dan por
  rota las vistas previas, los buscadores y los monitores (le pasó a `/glosario`). `web.test.ts` cruza
  las dos listas y falla si falta una; las rutas `/dev/` quedan fuera a propósito.
- Estilos: un `styles.css` y ya. Sin framework de CSS.
- **Diseño con `/impeccable`.** Su proyecto es `apps/web`: desde la raíz, pásale `--target` con un archivo de
  ahí (`impeccable context --target apps/web/src/pages/Fight.tsx`), o preguntará qué app usar. Lee el
  `PRODUCT.md` de la raíz y **`apps/web/DESIGN.md`, el sistema visual**: si cambias un color de
  `tokens.ts`/`styles.css`, cámbialo también ahí (`tokens.test.ts` falla si no). Los dos se versionan;
  `.impeccable/` es estado local. Impeccable decide la dirección; `ux-reviewer` comprueba en el navegador.
- **`/dev/combate/:semilla`** (solo con `pnpm dev`, fuera del build): un combate de nivel 10-30 simulado
  en el navegador y pintado con la pantalla de combate de verdad. La base local solo tiene peleones
  de nivel 1 a puños; es la forma de ver mañas, armas rotas, rótulos y resúmenes sin desplegar.

## Arte

El arte son datos (`apps/web/src/art/`), con dos renderers que hay que tocar a la vez. Antes de dar por buena
una ruta SVG nueva: `pnpm --filter @camorra/web art <dir>`. **Antes de tocar `art/`, `timeline*.ts` u
`og.png`, lee `.claude/rules/arte.md`** (se carga sola con Read/Edit, no con la shell).

## Convenciones

- Paquetes del workspace: `@camorra/engine`, `@camorra/shared`, `@camorra/server`,
  `@camorra/web`.
- Los paquetes exportan **TypeScript fuente** (`exports: "./src/index.ts"`), sin paso de
  build intermedio. Vite y tsx los consumen directamente.
- Un solo `eslint.config.js` en la raíz, y un `vitest.config.ts` raíz. La única
  excepción es `apps/server/vitest.config.ts`: los tests de integración necesitan
  apuntar a otra base de datos y no pueden correr en paralelo sobre ella.
- Tests junto al código: `src/loquesea.test.ts`.
- `packages/engine`: cero dependencias, sin `Math.random`, sin `Date`, sin imports no
  relativos. **ESLint lo bloquea** (regla en `eslint.config.js`), no es solo una convención.
  Los tests del motor sí pueden importar `vitest`.
- Todo lo que cruza la red se valida con esquemas Zod de `packages/shared`, en los dos lados.
- **El servidor no contiene reglas de juego.** Todo lo que decide algo (`simulate`,
  `addXp`, `rollLevelUpOptions`, `applyLevelUpOption`, `createBrute`, `slugify`) vive
  en el motor. Si te ves escribiendo una fórmula en `apps/server`, está en el sitio malo.
- Prisma 7 no admite `url` en el schema: la conexión va en `apps/server/prisma.config.ts`
  y el cliente usa el driver adapter de `pg`. `prisma` está fijado en 7.10.0 porque su
  tag `latest` en npm apunta a una release candidate de la 8.
- `ENGINE_VERSION` (`packages/engine/src/simulate.ts`) sube cada vez que cambian las reglas del combate.
  Los combates antiguos se siguen viendo: se reproducen desde su log guardado, no se
  vuelven a simular.
- **Los textos que ve el jugador llevan tildes.** Los comentarios del código no, para
  evitar problemas de codificación, pero la interfaz es español correcto.
- `apps/web/public/og.png` se genera con `pnpm --filter @camorra/web art` y se rasteriza
  a mano (ver `.claude/rules/arte.md`). Se versiona: no se construye en cada despliegue.

## El combate

**Antes de tocar `packages/engine/` o `combate.md`, lee `.claude/rules/combate.md`**: se carga sola
al abrir esos archivos con Read/Edit, pero no si trabajas solo con la shell. Ahí están las fórmulas
implementadas y cómo medir el balance; `combate.md` manda sobre `plan.md` §6. Si tocas números del catálogo, corre `pnpm balance`; si cambian las reglas del combate, sube
`ENGINE_VERSION` (ver Convenciones).

## Despliegue (Kamal en el VPS de Pantheon)

Produccion: `https://camorra.florescaceres.cl`, en un VPS compartido con otras apps
(Contabo, Ubuntu 24.04, usuario `deploy`). La ficha de despliegue vive en Pantheon.

**Antes de desplegar o de tocar `deploy.yml`, `.kamal/`, el `Dockerfile` o `TRUST_PROXY`, lee
`.claude/rules/cloudflare-proxy.md`**: un `kamal deploy` por Bash no la carga.

- `config/deploy.yml`: la app, kamal-proxy (TLS con certificado de origen de Cloudflare, healthcheck en
  `/api/health`) y dos accessories: `db` (PostgreSQL 16, alcanzable solo dentro de la red
  `kamal` como `camorra-db:5432`) y `backup` (`pg_dump` diario a Cloudflare R2, 30 dias).
- `.kamal/secrets` no tiene valores: lee la clave de Postgres de
  `~/.config/camorra/postgres-password`, el certificado de origen de
  `~/.config/camorra/origin-{cert,key}.pem` y las credenciales de R2 de `~/.config/pantheon/`.
  Sin esos archivos en la maquina que despliega, no hay deploy.
- Registry local de Kamal (`localhost:5555`): la imagen se construye en tu maquina y
  viaja al VPS por un tunel SSH. Hace falta Docker local y estar en el grupo `docker`.
- Kamal construye desde el **commit** actual (git clone del HEAD), no desde el arbol de
  trabajo: lo que no este commiteado no se despliega.

```bash
kamal setup                       # la primera vez: proxy, accessories y app
kamal deploy                      # cada despliegue
kamal app logs -f                 # logs de la app
kamal accessory exec backup --reuse "sh backup.sh"   # backup a mano
```

Las migraciones corren al arrancar el contenedor (`prisma migrate deploy`), asi que no hay
paso aparte. Sin pooler de por medio, `DATABASE_URL` y `DIRECT_URL` apuntan a lo mismo.

**Detras del proxy de Cloudflare (nube naranja, SSL Full strict):** apagar la nube naranja deja la app
sin HTTPS valido, y `TRUST_PROXY` es una lista de rangos, no un numero. Detalle en
`.claude/rules/cloudflare-proxy.md`.

**Reportes de la beta:** la franja de `ReportarProblema.tsx` (en cada `Pagina`) guarda en la
tabla `Feedback` y avisa al movil por ntfy si existe `NTFY_URL` (secreto, leido de
`~/.config/camorra/ntfy-url`; el tema de ntfy.sh lo lee cualquiera que lo sepa). Sin la
variable no avisa, pero el reporte queda guardado. Leerlos: `pnpm admin list-feedback`.

**El rate limit vive en memoria del proceso** y se reinicia en cada deploy. Con una sola
maquina basta; con varias, haria falta un almacen compartido.

## Antes de publicar

- El servidor sirve el frontend solo si existe `apps/web/dist`. En desarrollo no existe y
  de eso se encarga Vite con su proxy, asi que `pnpm dev` no cambia.
- **Pendiente** (plan.md §11): confirmar "Camorra" en el buscador oficial de INAPI. La
  busqueda previa y lo que falta estan en `docs/MARCAS.md`. No bloquea desplegar en privado.
- El contacto de `Legal.tsx` es `camorra@florescaceres.cl`, un reenvio de Cloudflare Email
  Routing (sin servidor de correo). No poner ahi un correo personal.

## Pruebas end-to-end

`pnpm e2e` levanta el servidor de produccion contra `camorra_test`, limpia la base y
juega el ciclo completo en Chromium. Es lo mismo que se despliega, no una version de
mentira. Necesita `pnpm exec playwright install chromium` la primera vez.

## Estado

Fases 0 a 6 completas. Quedan **torneos diarios** y **sonido** (`plan.md` §10).

<!-- PANTHEON:INICIO -->

## Ficha de despliegue (Pantheon)

Este proyecto está registrado en Pantheon. Su ficha vive en `~/code/app-pantheon/fichas/<slug>.md`
(no en este repo): créala o actualízala con la skill `pantheon-app-sheet`. Si en una sesión cambia el
stack, los servicios externos, las variables de entorno o el método de despliegue, actualízala antes de terminar.
<!-- PANTHEON:FIN -->
