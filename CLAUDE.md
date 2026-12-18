# CLAUDE.md — Camorra

El plan completo está en `plan.md`. Se trabaja **una fase a la vez** (sección 10) y no se
avanza sin cumplir el criterio de "Listo cuando". La sección 11 (contenido original) no es
negociable.

## Comandos

Los de `package.json`. `pnpm` se activa con `corepack enable pnpm` (Node 22 lo trae; no hay instalación global).

### Verificar sin gastar de mas

Cada llamada a una herramienta relee todo el contexto de la sesion: lo caro es el numero de turnos y
lo que queda en el contexto, no la salida de los tests (medido el 2026-12-14: ~137 k de contexto medio por turno).

- **`pnpm check`** (lint + typecheck + vitest con reporter `dot`) en un solo turno, no tres. `pnpm balance`
  solo si cambia el catalogo o el combate.
- Mientras iteras, el test del archivo tocado (`pnpm --filter <paquete> exec vitest run <archivo>`).
  En e2e, solo el spec afectado (`pnpm e2e e2e/<spec>.spec.ts`): la suite entera ya la corre CI en cada push.
- **Capturas de pantalla:** generarlas todas con un solo script y leerlas juntas en un turno (varios Read en
  paralelo), recortadas a la zona que importa: lo caro es el turno, no la imagen (medido el 2026-12-15). Subagente
  solo para una revision completa o con criterio independiente, no para mirar unas pocas.
- **Editar con Edit/Write, no con `sed -i` ni `python3 -`**: el hook de prettier + eslint solo salta con
  Edit|Write.
- Cuando abrir una sesion nueva: ver «Sesiones largas».

## Base de datos (local)

El `.env` de la raiz (ignorado por git) manda sobre los valores por defecto, y la shell
manda sobre el `.env`. Lo leen los scripts del servidor, vitest, playwright y Prisma.
**Claude: no intentes leer el `.env`** (está denegado y tumba la llamada entera); las variables están en
`.env.example`. Si añades una variable de entorno, apúntala ahí.
Lo propio de cada maquina (roles, instancias compartidas) va en `CLAUDE.local.md`, ignorado por git.

Hay dos caminos y ambos valen:

- **Docker** (`pnpm db:up`): `docker-compose.yml` levanta PostgreSQL 16 y crea
  `camorra` y `camorra_test`. Es lo que usa CI.
- **PostgreSQL nativo**: con un rol `camorra` (clave `camorra`) dueño de `camorra` y
  `camorra_test`. Si la instancia es compartida, no tocar nada fuera de `camorra*`.

Los tests de integracion corren contra `camorra_test` y truncan las tablas entre
tests, asi que nunca pisan la base de desarrollo.

## Frontend

Las reglas de `apps/web` (api.ts, rutas en dos sitios, estilos, `/impeccable`, `/dev/combate`) están en
`apps/web/CLAUDE.md`, que se carga al trabajar ahí. **Si añades una página desde la shell, léelo.**
`/impeccable` desde la raíz: pásale `--target` con un archivo de `apps/web`, o preguntará qué app usar.

## Arte

El arte son datos (`apps/web/src/art/`), con tres renderers que hay que tocar a la vez (dos de imagen y uno en texto, `art/svg.ts`). Antes de dar por buena
una ruta SVG nueva: `pnpm --filter @camorra/web art <dir>`. **Antes de tocar `art/` o `timeline*.ts`,
lee `.claude/rules/arte.md`; para vistas previas, `og.png` o iconos, `.claude/rules/arte-imagenes.md`** (se
cargan solas con Read/Edit, no con la shell).

## Convenciones

- Los paquetes exportan **TypeScript fuente** (`exports: "./src/index.ts"`), sin paso de
  build intermedio. Vite y tsx los consumen directamente.
- Un solo `eslint.config.js` en la raíz, y un `vitest.config.ts` raíz. La única
  excepción es `apps/server/vitest.config.ts`: los tests de integración necesitan
  apuntar a otra base de datos y no pueden correr en paralelo sobre ella.
- Tests junto al código: `src/loquesea.test.ts`.
- **Worktrees en una carpeta hermana**, `../elbruto-<tema>`, con `git worktree add`: nunca dentro del repo
  (ni `.worktrees/` ni `.claude/worktrees/`).
- `packages/engine`: cero dependencias, sin `Math.random`, sin `Date`, sin imports no
  relativos. **ESLint lo bloquea** (regla en `eslint.config.js`), no es solo una convención.
  Los tests del motor sí pueden importar `vitest`.
- Todo lo que cruza la red se valida con esquemas Zod de `packages/shared`, en los dos lados.
- **El servidor no contiene reglas de juego.** Todo lo que decide algo (`simulate`,
  `addXp`, `rollLevelUpOptions`, `applyLevelUpOption`, `createBrute`, `slugify`) vive
  en el motor. Si te ves escribiendo una fórmula en `apps/server`, está en el sitio malo.
- Prisma 7 no admite `url` en el schema: la conexión va en `apps/server/prisma.config.ts`
  y el cliente usa el driver adapter de `pg`. `prisma` está fijado en 7.10.1 porque su
  tag `latest` en npm apunta a una release candidate de la 8.
- `ENGINE_VERSION` (`packages/engine/src/simulate.ts`) sube cada vez que cambian las reglas del combate.
  Los combates antiguos se siguen viendo: se reproducen desde su log guardado, no se
  vuelven a simular.
- **Los textos que ve el jugador llevan tildes.** Los comentarios del código no, para
  evitar problemas de codificación, pero la interfaz es español correcto.
- `apps/web/public/og.png` se genera con `pnpm --filter @camorra/web art` y se rasteriza
  a mano (ver `.claude/rules/arte-imagenes.md`). Se versiona: no se construye en cada despliegue.

## El combate

**Antes de tocar `packages/engine/` o `combate.md`, lee `.claude/rules/combate.md`**: se carga sola
al abrir esos archivos con Read/Edit, pero no si trabajas solo con la shell. Ahí están las fórmulas
implementadas y cómo medir el balance; `combate.md` manda sobre `plan.md` §6. Si tocas números del catálogo, corre `pnpm balance`; si cambian las reglas del combate, sube
`ENGINE_VERSION` (ver Convenciones) y apunta qué cambió y por qué en `docs/historia-motores.md`, no en esos dos.

## Despliegue (Kamal en el VPS de Pantheon)

Produccion: `https://camorra.florescaceres.cl`, en un VPS compartido con otras apps
(Contabo, Ubuntu 24.04, usuario `deploy`). La ficha de despliegue vive en Pantheon.

**Antes de desplegar o de tocar `deploy.yml`, `.kamal/`, el `Dockerfile` o `TRUST_PROXY`, lee
`.claude/rules/cloudflare-proxy.md`**: un `kamal deploy` por Bash no la carga.

Kamal construye desde el **commit** HEAD: lo no commiteado no se despliega. Cómo desplegar, dónde
están los secretos, los accessories (`db`, `backup`) y los comandos: skill `desplegar`.

**Staging** (hoy sin uso; queda como recurso si hace falta): `https://camorra-staging.florescaceres.cl`, destino `staging` de Kamal (`-d staging`):
`config/deploy.staging.yml` encima de `deploy.yml`, `.kamal/secrets.staging`, servicio y base propios
(`camorra-staging-db`), sin backups y con `NO_INDEX`. Se despliega desde la rama que haya que probar. Detalle
en la skill `desplegar`.

**Detras del proxy de Cloudflare (nube naranja, SSL Full strict):** apagar la nube naranja deja la app
sin HTTPS valido, y `TRUST_PROXY` es una lista de rangos, no un numero. Con `EXIGIR_PROXY` la app
responde 403 a lo que no llega por Cloudflare. Detalle en
`.claude/rules/cloudflare-proxy.md`.

**Opiniones de la beta:** el botón «Opina» de `Opinar.tsx` (en la barra de cada `Pagina`) guarda en la
tabla `Feedback` y avisa al movil por ntfy si existe `NTFY_URL` (secreto, leido de
`~/.config/camorra/ntfy-url`; el tema de ntfy.sh lo lee cualquiera que lo sepa). Sin la
variable no avisa, pero el reporte queda guardado. Leerlos: `pnpm admin list-feedback`.

**Cuentas opcionales:** los enlaces de acceso salen por Resend (`RESEND_API_KEY`, secreto leido de
`~/.config/camorra/resend-api-key`; `MAIL_FROM` en `deploy.yml`, y su dominio debe estar verificado en Resend).
Sin la clave, en produccion pedir un enlace responde 503; entrar con contrasena va igual. Detalle en `plan.md` §4.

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

## Sesiones largas

Medido el 2026-12-14: una sesion empieza en ~39 k de contexto, pero un «sigue con la fase X» llega a
150-350 k en su primer turno, y mas de la mitad de la cache que se relee va en turnos por encima de 200 k.

- **Retomar desde la memoria, no desde transcripts:** no abrir los `.jsonl` de sesiones anteriores
  (8-14 k cada uno). El estado de una serie vive en su memoria; si falta algo, se anade ahi al cerrar.
- **Sesion nueva** si la tarea siguiente no usa lo ya leido, o si su memoria tiene un «Para empezar». Si sigue en
  los mismos archivos, continuar: el tope de 200k ya limita el gasto, y reexplorar 50k sale mas caro que seguir.
- **Relevo barato:** al cerrar una tarea con algo pendiente, dejar en su memoria un bloque «Para empezar» de 5 lineas
  como maximo: siguiente paso, rama, 3-6 archivos con la funcion o zona, y que no hace falta releer.
- **Compactar al cerrar cada subtarea** (PR abierto, revision terminada, despliegue comprobado):
  dejar lo pendiente en la memoria y proponer `/compact` o una sesion nueva (Claude no puede
  compactar solo). Lo que viene despues relee un contexto mucho mas chico.
- **Agrupar lecturas:** antes de explorar, listar lo que hace falta y pedirlo en un solo turno (varios
  `sed -n`/`grep`/Read en paralelo); una segunda tanda solo si la primera abre preguntas.
- **Subagentes, modelo y alcance** (medido el 2026-12-15: criticas y `ux-reviewer` son el 75 % de su gasto):
  - `model: sonnet` en la critica B (detector) y en las re-revisiones que solo comprueban arreglos concretos. Opus en
    la critica A y en la primera revision de una pantalla.
  - Encargo cerrado: pantalla, anchos, que cambio y que no mirar. Para comprobar un arreglo, solo la zona afectada.
    Si lleva navegador, pedirle tambien un solo script para todas las capturas y leerlas en paralelo.
  - Critica A+B solo para pantallas nuevas o redisenos; para un retoque basta `ux-reviewer`.
- **Archivos grandes por trozos:** `styles.css` tiene miles de lineas. `grep -n` para ubicar y leer
  con offset/limit; no releerlo entero tras cada cambio.

## Estado

Fases 0 a 6 completas. Quedan **torneos diarios** y **sonido** (`plan.md` §10).

<!-- PANTHEON:INICIO -->

## Ficha de despliegue (Pantheon)

Este proyecto está registrado en Pantheon. Su ficha vive en `~/code/app-pantheon/fichas/<slug>.md`
(no en este repo): créala o actualízala con la skill `pantheon-app-sheet`. Si en una sesión cambia el
stack, los servicios externos, las variables de entorno o el método de despliegue, actualízala antes de terminar.
<!-- PANTHEON:FIN -->
